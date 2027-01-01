/* Authoritative guest-record layouts. Consumers use these named accessors and
 * never calculate record offsets or touch linear memory directly. Host-side
 * handles contain only a runtime identity and a record address. */
(function (root) {
    var Heap = root.GuestVMHeap;
    var ValueCells = root.GuestVMValueCells;
    var Bytecode = root.GuestVMBytecode;
    var ProgramDebugLayout = root.GuestVMProgramDebugLayout;
    var StringHash = root.GuestVMStringHash;
    if (typeof module !== "undefined" && module.exports) {
        Heap = require("./heap.js");
        ValueCells = require("./value_cell.js");
        Bytecode = require("./bytecode.js");
        ProgramDebugLayout = require("./program_debug_layout.js");
        StringHash = require("./string_hash.js");
    }

    var CELL_BYTES = ValueCells.PAYLOAD_BYTES;
    var INITIAL_ARRAY_CAPACITY = 4;
    var DENSE_ARRAY_GROWTH_FACTOR = 4;
    /* Keep ordinary numeric work buffers dense even when their first write
     * is far from zero. Bound hole-only preallocation to 16 MiB of cells;
     * larger arrays start sparse and sequential writes can still grow dense
     * storage geometrically. This is a general storage policy, not a logical
     * length limit or a limit on the number of actual elements. */
    var MAX_INITIAL_DENSE_ARRAY_CAPACITY = 1 << 20;
    var INITIAL_DENSE_ARRAY_BUDGET_SHIFT = 3;
    var MAX_VECTOR_LENGTH = 134217726;
    /* Record algorithms (property storage and strings) are shared with
     * native execution. Cache code only: the memory argument selects a heap
     * on every call, so no runtime/owner is retained by this service. */
    var propertyKernelEntries = {};

    function compilePropertyStorageKernel(name, memory, resultOptions) {
        var nativeStorage = !!memory.nativeAddress(0);
        var returnsHeapOffset = !!resultOptions && resultOptions.returnsHeapOffset;
        var cacheKey = "$" + name + (nativeStorage ? ":native" : ":js") +
            (returnsHeapOffset ? ":offset" : ":scalar");
        if (propertyKernelEntries[cacheKey]) return propertyKernelEntries[cacheKey];
        var Compiler = root.GuestVMKernelCompiler;
        var Backend = nativeStorage ? root.GuestVMKernelX86Backend : root.GuestVMKernelJSBackend;
        var kernels = root.GuestVMPropertyStorageKernel;
        var strings = root.GuestVMStringKeyKernel;
        if (typeof module !== "undefined" && module.exports) {
            Compiler = require("./aot/kernel_compiler.js");
            Backend = nativeStorage ? require("./aot/backend_x86.js") : require("./aot/backend_js.js");
            kernels = require("./property_storage_kernel.js");
            strings = require("./string_key_kernel.js");
        }
        var dependencies = {}, key;
        for (key in kernels) {
            if (Object.prototype.hasOwnProperty.call(kernels, key)) dependencies[key] = kernels[key];
        }
        for (key in strings) {
            if (Object.prototype.hasOwnProperty.call(strings, key)) dependencies[key] = strings[key];
        }
        dependencies.stringHashStep = stringHashStep;
        var ir = new Compiler().compileGraph(
            kernels[name] || strings[name], dependencies,
            {constantBindings: Records.KernelConstants,
             constantNamespaces: {RecordLayout: Records.KernelConstants}});
        var compiled = new Backend().compile(ir);
        var entry = nativeStorage ? (returnsHeapOffset ? compiled.callMemoryOffset : compiled.callMemoryI32) : compiled.fn;
        if (!entry) throw new Error("property kernel has no compatible memory entry: " + name);
        propertyKernelEntries[cacheKey] = entry;
        return entry;
    }

    /* Shared 3/2 geometric growth policy for both execution backends. Large
     * tagged-cell vectors otherwise reserve nearly a second array's worth of
     * unused cells, in addition to keeping the old backing live during copy.
     * Validate before addition so a large index cannot wrap capacity. */
    function grownArrayCapacityKernel(capacity, required) {
        if (required > MAX_VECTOR_LENGTH) return 0;
        if (capacity < INITIAL_ARRAY_CAPACITY) capacity = INITIAL_ARRAY_CAPACITY;
        while (capacity < required) {
            var growth = capacity >>> 1;
            if (growth > MAX_VECTOR_LENGTH - capacity) capacity = required;
            else capacity = capacity + growth;
        }
        return capacity;
    }

    function initialArrayCapacityKernel(length, maximumBytes, cellBytes) {
        if (length < 0 || length > MAX_INITIAL_DENSE_ARRAY_CAPACITY ||
                length * cellBytes > (maximumBytes >>> INITIAL_DENSE_ARRAY_BUDGET_SHIFT)) return INITIAL_ARRAY_CAPACITY;
        if (length < INITIAL_ARRAY_CAPACITY) return INITIAL_ARRAY_CAPACITY;
        return length;
    }

    /* Density alone is not enough: an initially distant write can be followed
     * by many nearby writes. Keep bounded work tables dense even before their
     * first write, using exactly the constructor's heap budget. Very distant
     * indices still use descriptors; growing dense arrays retain geometric
     * growth beyond the initial allocation budget. */
    function denseArrayIndexKernel(index, capacity, maximumBytes, cellBytes) {
        if (index < 0 || index >= MAX_VECTOR_LENGTH) return 0;
        if (index < capacity * DENSE_ARRAY_GROWTH_FACTOR) return 1;
        if (index < initialArrayCapacityKernel(index + 1, maximumBytes, cellBytes)) return 1;
        return 0;
    }

    var OBJECT_PROTOTYPE = 0;
    var OBJECT_PROPERTIES = 4;
    var OBJECT_EXTENSIBLE = 8;
    var OBJECT_PROPERTY_INDEX = 12;
    var OBJECT_BYTES = 16;
    var PROPERTY_INDEX_HEAD = 0;
    var PROPERTY_INDEX_VERSION = 4;
    var PROPERTY_INDEX_COUNT = 8;
    var PROPERTY_INDEX_CAPACITY = 12;
    var PROPERTY_INDEX_SLOTS = 16;
    var PROPERTY_INDEX_MINIMUM_PROPERTIES = 32;
    /* Prototype dictionaries are shared by many receivers; an optional
     * index amortizes at a smaller size than an ordinary instance's index. */
    var PROPERTY_INDEX_MINIMUM_PROTOTYPE_PROPERTIES = 4;
    var PROPERTY_STORAGE_LENGTH = 0;
    var PROPERTY_STORAGE_CAPACITY = 4;
    var PROPERTY_STORAGE_LIVE_COUNT = 8;
    var PROPERTY_STORAGE_HASH = 12;
    var PROPERTY_STORAGE_ENTRIES = 16;
    var PROPERTY_NEXT = 0;
    var PROPERTY_KEY = 4;
    var PROPERTY_ATTRIBUTES = 8;
    var PROPERTY_SETTER = 12;
    var PROPERTY_VALUE = 16;
    var PROPERTY_BYTES = PROPERTY_VALUE + CELL_BYTES;

    /* A transient descriptor view starts at the key in either layout. Put
     * packed padding last: the common value cell is then at the same offset
     * as a legacy descriptor, and its binary64 payload is 8-byte aligned. */
    var PROPERTY_DESCRIPTOR_KEY = 0;
    var PROPERTY_DESCRIPTOR_ATTRIBUTES = PROPERTY_ATTRIBUTES - PROPERTY_KEY;
    var PROPERTY_DESCRIPTOR_SETTER = PROPERTY_SETTER - PROPERTY_KEY;
    var PROPERTY_DESCRIPTOR_VALUE = PROPERTY_VALUE - PROPERTY_KEY;
    var PROPERTY_ENTRY_KEY = PROPERTY_DESCRIPTOR_KEY;
    var PROPERTY_ENTRY_ATTRIBUTES = PROPERTY_DESCRIPTOR_ATTRIBUTES;
    var PROPERTY_ENTRY_SETTER = PROPERTY_DESCRIPTOR_SETTER;
    var PROPERTY_ENTRY_VALUE = PROPERTY_DESCRIPTOR_VALUE;
    var PROPERTY_ENTRY_PADDING = PROPERTY_ENTRY_VALUE + CELL_BYTES;
    var PROPERTY_ENTRY_BYTES = PROPERTY_ENTRY_PADDING + Heap.WORD_BYTES;
    var PROPERTY_STORAGE_INITIAL_CAPACITY = 4;
    var PROPERTY_RECORD_SNAPSHOT_PIN = 0x80000000 | 0;
    var PROPERTY_STORAGE_EPOCH_MASK = 0x7fffffff;

    var STRING_LENGTH = 0;
    var STRING_HASH = 4;
    var STRING_CHARS = 8;
    var STRING_ROPE_LEFT = 8;
    var STRING_ROPE_RIGHT = 12;
    var STRING_ROPE_DEPTH = 16;
    var STRING_ROPE_FLAG = 1;
    var STRING_LATIN1_FLAG = 2;
    var VECTOR_SHARED_METADATA_FLAG = 1;
    var VECTOR_BACKED_FLAG = 2;
    var STRING_SLICE_FLAG = 4;
    var STRING_KEY_HASH_FLAG = 8;
    /* Refinements of ROPE, not additional GC edges or backing layouts.
     * FOREST orders balanced blocks by decreasing depth. APPEND adds a
     * length-bounded append tail to a block or forest. */
    var STRING_FOREST_FLAG = 16;
    var STRING_APPEND_FLAG = 32;
    /* Internal flat storage only. Roots expose immutable bounded prefixes;
     * a pristine backing may extend its written high-water mark, never
     * overwrite it. Promotion freezes it before exposing the full value. */
    var STRING_APPEND_BACKING_FLAG = 64;
    var STRING_HASH_OFFSET_BASIS = StringHash.offsetBasis;
    var STRING_HASH_PRIME = StringHash.prime;
    var STRING_SLICE_BACKING = 8;
    var STRING_SLICE_START = 12;
    var STRING_DECODE_CHUNK_UNITS = 256;

    var VECTOR_LENGTH = 0;
    var VECTOR_CAPACITY = 4;
    var VECTOR_CELLS = 8;
    var VECTOR_BACKING = VECTOR_CELLS;
    var BACKED_PROGRAM_DATA_RECORD_BYTES = Heap.HEADER_SIZE + VECTOR_BACKING + 2 * Heap.WORD_BYTES;

    var ARRAY_PROTOTYPE = 0;
    var ARRAY_PROPERTIES = 4;
    var ARRAY_ELEMENTS = 8;
    var ARRAY_RESERVED = 12;
    var ARRAY_LENGTH = 16;
    var ARRAY_INDEXED_DESCRIPTORS = 20;
    var ARRAY_BYTES = 24;

    var ENVIRONMENT_PARENT = 0;
    var ENVIRONMENT_COUNT = 4;
    var ENVIRONMENT_PROGRAM = 8;
    var ENVIRONMENT_RESERVED = 12;
    /* Scope data (catch name / with object / eval bindings) and an arguments
     * detachment bitmap can coexist. They are independent traced edges. */
    var ENVIRONMENT_ARGUMENT_MAP = 16;
    var ENVIRONMENT_PADDING = 20;
    var ENVIRONMENT_CELLS = 24;

    var FUNCTION_PROTOTYPE = 0;
    var FUNCTION_PROPERTIES = 4;
    var FUNCTION_CLOSURE = 8;
    var FUNCTION_METADATA = 12;
    var FUNCTION_HOME_CONTEXT = 16;
    var FUNCTION_GC_NEXT = 20;
    var FUNCTION_BYTES = 24;

    var FRAME_PROGRAM = 0;
    var FRAME_ENVIRONMENT = 4;
    var FRAME_CALLER = 8;
    var FRAME_PC = 12;
    var FRAME_RETURN_SLOT = 16;
    var FRAME_REGISTER_COUNT = 20;
    var FRAME_HANDLER = 24;
    var FRAME_CONTEXT = 28;
    var FRAME_CALLABLE = 32;
    var FRAME_INCOMING_COUNT = 36;
    var FRAME_INCOMING_DESCRIPTORS = 40;
    var FRAME_INCOMING_OFFSET = 44;
    var FRAME_REGISTERS = 48;

    var HANDLER_NEXT = 0;
    var HANDLER_TARGET = 4;
    var HANDLER_BINDING_SLOT = 8;
    var HANDLER_RESERVED = 12;
    var HANDLER_BYTES = 16;

    var BYTECODE_LENGTH = 0;
    var BYTECODE_EXECUTION_CACHE = 4;
    var BYTECODE_WORDS = 8;
    var BYTECODE_COMPACT_FLAG = 1;
    var BYTECODE_COMPACT8_FLAG = 2;
    var BYTECODE_BACKED_FLAG = 4;
    var BYTECODE_STORAGE_FLAG_MASK = BYTECODE_COMPACT_FLAG | BYTECODE_BACKED_FLAG;
    var BYTECODE_BACKING = BYTECODE_WORDS;
    var BYTECODE_WIDE_COUNT_SHIFT = 2;
    var BYTECODE_PACKED_UNIT_BYTES = 2;
    var BYTECODE_PACKED_MINUS_ONE = 65534;
    var BYTECODE_PACKED_WIDE = 65535;
    var BYTECODE_PACKED8_MINUS_ONE = 254;
    var BYTECODE_PACKED8_WIDE = 255;
    var BYTECODE_WIDE_ENTRY_WORDS = 2;
    var INTEGER_VECTOR_EXECUTION_CACHE = 8;
    var INTEGER_VECTOR_RESERVED = 12;
    var INTEGER_VECTOR_VALUES = 16;
    var CONSTANT_POOL_LENGTH = 0;
    var CONSTANT_POOL_EXECUTION_CACHE = 4;
    var CONSTANT_POOL_TAGS = 8;
    var CONSTANT_POOL_PAYLOAD_BYTES = 4;

    var PROGRAM_BYTECODE = 0;
    var PROGRAM_CONSTANTS = 4;
    var PROGRAM_CONSTANT_REGISTERS = 8;
    var PROGRAM_BINDING_REGISTERS = 12;
    var PROGRAM_PARAMETER_SLOTS = 16;
    var PROGRAM_REGISTER_COUNT = 20;
    var PROGRAM_ARGUMENTS_SLOT = 24;
    var PROGRAM_THIS_SLOT = 28;
    var PROGRAM_SELF_BINDING_NAME = 32;
    var PROGRAM_METADATA = 36;
    var PROGRAM_FLAGS = 40;
    var PROGRAM_BINDING_COUNT = 44;
    var PROGRAM_SOURCE = 48;
    /* Use the existing final payload word; the program record does not grow.
     * Only environment-backed programs need a slot-to-name vector. */
    var PROGRAM_BINDING_NAMES = 52;
    var PROGRAM_DEBUG_REFERENCE = 56;
    var PROGRAM_ACTIVATION_LAYOUT = 60;
    var PROGRAM_BINDING_INDEX = 64;
    var PROGRAM_RESERVED = 68;
    var PROGRAM_BYTES = 72;
    var PROGRAM_BINDING_INDEX_MINIMUM_NAMES = 32;

    var CONTEXT_GLOBAL = 0;
    var CONTEXT_ACTIVE_FRAME = 4;
    var CONTEXT_FLAGS = 8;
    var CONTEXT_NEXT = 12;
    var CONTEXT_BYTES = 16;

    var ROOT_SLOT_VALUE = 0;
    var ROOT_SLOT_NEXT = CELL_BYTES;
    var ROOT_SLOT_BYTES = ROOT_SLOT_NEXT + 4;

    var ENGINE_EXIT_REASON = 0;
    var ENGINE_PC = 4;
    var ENGINE_RESULT_CELL = 8;
    var ENGINE_INSTRUCTIONS = 12;
    var ENGINE_HEAP_BUMP = 16;
    var ENGINE_HEAP_LIMIT = 20;
    var ENGINE_CURRENT_FRAME = 24;
    var ENGINE_CALL_REJECT_REASON = 28;
    var ENGINE_FREE_FRAME = 32;
    var ENGINE_SCRATCH_LEFT = 36;
    /* Each scratch area can hold a complete tagged value or a binary64
     * temporary. Word-sized slots let those writes corrupt adjacent fields. */
    var ENGINE_SCRATCH_RIGHT = ENGINE_SCRATCH_LEFT + CELL_BYTES;
    var ENGINE_PLATFORM_SERVICES = ENGINE_SCRATCH_RIGHT + CELL_BYTES;
    var ENGINE_OPCODE_COUNTS = ENGINE_PLATFORM_SERVICES + 4;
    var ENGINE_CLOCK_SECONDS = ENGINE_SCRATCH_LEFT;
    var ENGINE_CLOCK_MICROSECONDS = ENGINE_CLOCK_SECONDS + 4;
    /* Include reserved slot zero; allocator fields follow this vector. */
    var ENGINE_OPCODE_TAG_STRIDE = Bytecode.NAMES.length;
    var ENGINE_OPCODE_TAG_COUNT = ValueCells.Tags.REFERENCE + 1;
    var ENGINE_OPCODE_LEFT_TAG_BASE = ENGINE_OPCODE_TAG_STRIDE;
    var ENGINE_OPCODE_RIGHT_TAG_BASE = ENGINE_OPCODE_TAG_STRIDE *
        (1 + ENGINE_OPCODE_TAG_COUNT);
    var ENGINE_OPCODE_COUNT = ENGINE_OPCODE_TAG_STRIDE *
        (1 + ENGINE_OPCODE_TAG_COUNT * 2);
    var ENGINE_NATIVE_REGION_END =
        ENGINE_OPCODE_COUNTS + ENGINE_OPCODE_COUNT * 4;
    var ENGINE_NATIVE_FREE_REGION = ENGINE_NATIVE_REGION_END + 4;
    var ENGINE_NATIVE_TAIL_BUMP = ENGINE_NATIVE_FREE_REGION + 4;
    var ENGINE_NATIVE_TAIL_LIMIT = ENGINE_NATIVE_TAIL_BUMP + 4;
    var ENGINE_NATIVE_MAX_LIMIT = ENGINE_NATIVE_TAIL_LIMIT + 4;
    var ENGINE_NATIVE_REGION_ACTIVE = ENGINE_NATIVE_MAX_LIMIT + 4;
    var ENGINE_ALLOCATION_FAILED = ENGINE_NATIVE_REGION_ACTIVE + 4;
    var ENGINE_NATIVE_RETIRED_REGION = ENGINE_ALLOCATION_FAILED + 4;
    var ENGINE_PROPERTY_CACHE = ENGINE_NATIVE_RETIRED_REGION + 4;
    /* Contract 104 uses only the slot column: hints contain no references.
     * Preserve the former guard columns as reserved space in this cutover so
     * unrelated collector-state offsets do not move at the same time. */
    /* Two recent insertion-order slots per key-hash bucket. These are hints,
     * not object/key pointers: validate each against the current live table. */
    var PROPERTY_CACHE_ENTRY_BYTES = 2 * Heap.WORD_BYTES;
    var PROPERTY_CACHE_ENTRY_COUNT = 256;
    var ENGINE_PROPERTY_CACHE_PRIMARY_SLOT = ENGINE_PROPERTY_CACHE;
    var ENGINE_PROPERTY_CACHE_SECONDARY_SLOT = ENGINE_PROPERTY_CACHE + Heap.WORD_BYTES;
    var ENGINE_GC_GENERATION = ENGINE_PROPERTY_CACHE +
        PROPERTY_CACHE_ENTRY_BYTES * PROPERTY_CACHE_ENTRY_COUNT;
    var ENGINE_GC_STACK_BASE = ENGINE_GC_GENERATION + 4;
    var ENGINE_GC_STACK_LIMIT = ENGINE_GC_STACK_BASE + 4;
    var ENGINE_GC_COLLECTIONS = ENGINE_GC_STACK_LIMIT + 4;
    var ENGINE_GC_ROOT = ENGINE_GC_COLLECTIONS + 4;
    var ENGINE_GC_CONTEXT_HEAD = ENGINE_GC_ROOT + 4;
    var ENGINE_GC_NATIVE_FUNCTION_HEAD = ENGINE_GC_CONTEXT_HEAD + 4;
    var ENGINE_GC_ROOT_SLOT_HEAD = ENGINE_GC_NATIVE_FUNCTION_HEAD + 4;
    var ENGINE_GC_MARK_US = ENGINE_GC_ROOT_SLOT_HEAD + 4;
    var ENGINE_GC_SWEEP_US = ENGINE_GC_MARK_US + 4;
    var ENGINE_GC_INDEX_US = ENGINE_GC_SWEEP_US + 4;
    var ENGINE_GC_TOTAL_US = ENGINE_GC_INDEX_US + 4;
    var ENGINE_GC_MAX_PAUSE_US = ENGINE_GC_TOTAL_US + 4;
    var ENGINE_GC_LIVE_BYTES = ENGINE_GC_MAX_PAUSE_US + 4;
    var ENGINE_GC_STRESS_INTERVAL = ENGINE_GC_LIVE_BYTES + 4;
    var GC_STRESS_DEFAULT_INTERVAL = 1000000;
    var ENGINE_GC_STRESS_REMAINING = ENGINE_GC_STRESS_INTERVAL + 4;
    /* Free-only intrusive links are scratch, never object references. Exact
     * small classes avoid scanning the many common aligned fragment sizes;
     * larger classes divide each power-of-two range into eight intervals. */
    var MIN_NATIVE_REGION_BYTES = 256 + Heap.HEADER_SIZE;
    var NATIVE_FREE_SMALL_MAX = 4096;
    var NATIVE_FREE_SMALL_COUNT =
        (NATIVE_FREE_SMALL_MAX - MIN_NATIVE_REGION_BYTES) / Heap.RECORD_ALIGNMENT + 1;
    var NATIVE_FREE_LARGE_MIN_SHIFT = 12;
    var NATIVE_FREE_LARGE_MAX_SHIFT = 30;
    var NATIVE_FREE_SUBCLASS_BITS = 3;
    var NATIVE_FREE_SUBCLASS_COUNT = 1 << NATIVE_FREE_SUBCLASS_BITS;
    var NATIVE_FREE_BIN_COUNT = NATIVE_FREE_SMALL_COUNT +
        (NATIVE_FREE_LARGE_MAX_SHIFT - NATIVE_FREE_LARGE_MIN_SHIFT + 1) *
        NATIVE_FREE_SUBCLASS_COUNT;
    var NATIVE_FREE_BITMAP_WORDS = (NATIVE_FREE_BIN_COUNT + 31) >>> 5;
    var NATIVE_FREE_DOMAIN_COUNT = 2;
    var NATIVE_FREE_DOMAIN_BIN_STRIDE = NATIVE_FREE_BITMAP_WORDS * 32;
    var FREE_REGION_PREVIOUS = Heap.HEADER_SIZE;
    var FREE_BIN_NEXT = FREE_REGION_PREVIOUS + Heap.WORD_BYTES;
    var FREE_BIN_PREVIOUS = FREE_BIN_NEXT + Heap.WORD_BYTES;
    var ENGINE_FREE_INDEX_VALID = ENGINE_GC_STRESS_REMAINING + Heap.WORD_BYTES;
    var ENGINE_FREE_BIN_SUMMARY = ENGINE_FREE_INDEX_VALID + Heap.WORD_BYTES;
    var ENGINE_RESERVE_FREE_BIN_SUMMARY = ENGINE_FREE_BIN_SUMMARY + Heap.WORD_BYTES;
    var ENGINE_FREE_BIN_BITMAP = ENGINE_RESERVE_FREE_BIN_SUMMARY + Heap.WORD_BYTES;
    var ENGINE_FREE_BIN_HEADS = ENGINE_FREE_BIN_BITMAP +
        NATIVE_FREE_DOMAIN_COUNT * NATIVE_FREE_BITMAP_WORDS * Heap.WORD_BYTES;
    var ENGINE_RANDOM_STATE = ENGINE_FREE_BIN_HEADS +
        NATIVE_FREE_DOMAIN_COUNT * NATIVE_FREE_DOMAIN_BIN_STRIDE * Heap.WORD_BYTES;
    var ENGINE_EXTERNAL_BUFFER_BYTES = ENGINE_RANDOM_STATE + Heap.WORD_BYTES;
    var ENGINE_EXTERNAL_BUFFER_THRESHOLD = ENGINE_EXTERNAL_BUFFER_BYTES + Heap.WORD_BYTES;
    var ENGINE_EXTERNAL_BUFFER_REQUEST = ENGINE_EXTERNAL_BUFFER_THRESHOLD + Heap.WORD_BYTES;
    var ENGINE_ALLOCATION_REQUEST_BYTES = ENGINE_EXTERNAL_BUFFER_REQUEST + Heap.WORD_BYTES;
    var ENGINE_STATE_BYTES = ENGINE_ALLOCATION_REQUEST_BYTES + Heap.WORD_BYTES;

    var REGEXP_PATTERN = 0;
    var REGEXP_FLAGS = 4;
    var REGEXP_PROTOTYPE = 8;
    var REGEXP_PROPERTIES = 12;
    var REGEXP_BYTES = 16;

    var BUFFER_VIEW_BACKING = 0;
    var BUFFER_VIEW_OFFSET = 4;
    var BUFFER_VIEW_LENGTH = 8;
    var BUFFER_VIEW_PROTOTYPE = 12;
    var BUFFER_VIEW_PROPERTIES = 16;
    var BUFFER_VIEW_KIND = 20;
    var BUFFER_VIEW_BYTES = 24;

    var BUFFER_BACKING_POINTER = 0;
    var BUFFER_BACKING_LENGTH = 4;
    var BUFFER_BACKING_METADATA = 8;
    var BUFFER_BACKING_DATA = 16;

    var PLATFORM_DLSYM_POINTER = 0;
    var PLATFORM_WRITE_POINTER = 4;
    var PLATFORM_POLL_POINTER = 8;
    var PLATFORM_CLOCK_GETTIME_POINTER = 12;
    var PLATFORM_EXIT_POINTER = 16;
    var PLATFORM_ARRAY_SLICE_POINTER = 20;
    var PLATFORM_ARRAY_CONCAT_POINTER = 24;
    var PLATFORM_GETTIMEOFDAY_POINTER = 28;
    var PLATFORM_DATE_INTRINSIC_POINTER = 32;
    var PLATFORM_NUMERIC_PROPERTY_POINTER = 36;
    var PLATFORM_STRTOD_POINTER = 40;
    var PLATFORM_MALLOC_POINTER = 44;
    var PLATFORM_FREE_POINTER = 48;
    var PLATFORM_SNPRINTF_POINTER = 52;
    var PLATFORM_MEMSET_POINTER = 56;
    var PLATFORM_CALLOC_POINTER = 60;
    var PLATFORM_SERVICES_BYTES = 64;

    var ATTR_WRITABLE = 1;
    var ATTR_ENUMERABLE = 2;
    var ATTR_CONFIGURABLE = 4;
    var ATTR_ACCESSOR = 8;
    var DEFAULT_ATTRIBUTES = ATTR_WRITABLE | ATTR_ENUMERABLE | ATTR_CONFIGURABLE;

    function Records(heap, cells) {
        if (!heap || !cells || cells.heap !== heap) {
            throw new TypeError("heap records require one heap and its value cells");
        }
        if (heap.memory.allocation && heap.memory.allocation.isNative) {
            var records = this;
            heap.bufferBackingReleaser = function (address) {
                records.releaseExternalBufferBacking(address);
            };
        }
        this.heap = heap;
        this.cells = cells;
        this.externalBackingBytes = 0;
    }

    Records.Attributes = {WRITABLE: ATTR_WRITABLE,
                          ENUMERABLE: ATTR_ENUMERABLE,
                          CONFIGURABLE: ATTR_CONFIGURABLE,
                          ACCESSOR: ATTR_ACCESSOR,
                          DEFAULT: DEFAULT_ATTRIBUTES};
    /* Buffer and typed-array view kinds are part of the record ABI. Keep one
     * definition for portable typed arrays and native intrinsic dispatch. */
    Records.BufferKinds = {BUFFER: 0, ARRAY_BUFFER: 1,
        UINT8: 2, UINT16: 3, UINT32: 4, INT32: 5,
        FLOAT32: 6, FLOAT64: 7, INT8: 8, INT16: 9, UINT8_CLAMPED: 10};
    Records.TypedArrayConstants = {CLAMP_MAX: 255, CLAMP_HALF: 0.5};
    Records.contextAllocationBytes = function (propertyCount) {
        var bytes = Heap.HEADER_SIZE + OBJECT_BYTES + Heap.HEADER_SIZE + CONTEXT_BYTES;
        if (propertyCount) bytes += Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + propertyCount * PROPERTY_ENTRY_BYTES;
        return bytes;
    };
    Records.BytecodeLayout = {wideCountContract: 60};
    /* Executable compatibility changes independently of the heap layout.
     * Bump when native kernel/backend semantics change: loaders deliberately
     * do not fingerprint current sources at startup. */
    Records.NativeInterpreterContractVersion = 199;
    /* Frame header flags select a return continuation, not a bit set. A
     * portable-created callee can hand ordinary return ownership to native
     * execution once its registers and caller continuation are initialized. */
    Records.FrameReturnModes = {PORTABLE: 0, CALL: 1, CONSTRUCT: 2,
        INDIRECT_EVAL_COMPILE: 3, FUNCTION_COMPILE: 4, DIRECT_EVAL_COMPILE: 5};
    Records.ProgramFlags = {USES_ARGUMENTS: 1, STRICT: 2, EVAL_CODE: 4};
    /* Immutable program-owned tuple, traced as an ordinary VALUE_VECTOR.
     * Byte offsets describe binding locations, never invocation addresses. */
    Records.ActivationLayout = {REGISTERS: 0, PARAMETER_OFFSETS: 1,
        THIS_OFFSET: 2, ARGUMENTS_OFFSET: 3, COUNT: 4};
    Records.HeapSizePolicy = Heap.SizePolicy;
    Records.ProgramDebugLayout = ProgramDebugLayout;
    /* Ordinary-object header flags retain internal [[Class]] identity even
     * after a public prototype change. Other record kinds have their own
     * flag namespaces (strings, frames and property storage). */
    Records.ObjectClassFlags = {DATE: 1, ERROR: 2, PRIMITIVE_WRAPPER: 4,
        MATH: 8, JSON: 16};
    /* Non-ordinary object records have no extensibility payload word. This
     * bit belongs only to their header namespace, never ordinary objects. */
    Records.ExoticObjectFlags = {NON_EXTENSIBLE: 0x40000000};
    Records.ObjectClassNames = ["Object", "Undefined", "Null", "Boolean",
        "Number", "String", "Array", "Arguments", "Function", "RegExp", "Date", "Error",
        "Math", "JSON"];
    Records.ObjectClassConstants = {};
    var objectClassIndex = 0;
    while (objectClassIndex < Records.ObjectClassNames.length) {
        Records.ObjectClassConstants["OBJECT_CLASS_" +
            Records.ObjectClassNames[objectClassIndex].toUpperCase()] = objectClassIndex++;
    }
    Records.EnvironmentFlags = {SINGLE_BINDING: 1, DETACHED_ARGUMENTS: 2, PROVIDE_THIS: 4, IMMUTABLE_BINDING: 8};
    Records.ContextFlags = {IMPLEMENTATION: 1};
    Records.HandlerFlags = {LEXICAL_BINDING: 1};
    Records.ArgumentsLayout = {UNMAPPED_ENVIRONMENT: 4294967295};
    Records.ArgumentsLayout.MAPPING_WORD_BITS = Heap.WORD_BYTES * 8;
    Records.grownArrayCapacity = grownArrayCapacityKernel;
    Records.initialArrayCapacity = initialArrayCapacityKernel;
    Records.denseArrayIndex = denseArrayIndexKernel;
    Records.isDirectArrayIndex = function (key) {
        return typeof key === "number" && key >= 0 &&
            key < 4294967295 && key === Math.floor(key);
    };
    Records.isArrayIndex = function (key) {
        if (Records.isDirectArrayIndex(key)) return true;
        if (key === "") return false;
        var number = Number(key);
        return Records.isDirectArrayIndex(number) && String(number) === key;
    };

    Records.PropertyStorageLayout = {
        ENTRY_BYTES: PROPERTY_ENTRY_BYTES,
        ENTRIES: PROPERTY_STORAGE_ENTRIES,
        VALUE: PROPERTY_ENTRY_VALUE
    };
    Records.LegacyPackedPropertyLayout = {compilerVersion: 51, VALUE: 16};
    Records.PropertyRecordSnapshotPin = PROPERTY_RECORD_SNAPSHOT_PIN;

    /* Kernel-dialect source declares same-named constants so it remains
     * independently parseable. The compiler substitutes these authoritative
     * record-layout values, avoiding duplicated offsets in the dispatcher. */
    Records.KernelConstants = {
        /* Canonical interpreter dependencies. Record fields include the
         * header; engine fields remain relative to its payload. */
        STRING_LENGTH: Heap.HEADER_SIZE + STRING_LENGTH,
        STRING_HASH: Heap.HEADER_SIZE + STRING_HASH,
        STRING_CHARS: Heap.HEADER_SIZE + STRING_CHARS,
        STRING_CODE_UNIT_BYTES: 2,
        FRAME_PC: Heap.HEADER_SIZE + FRAME_PC,
        FRAME_RETURN_SLOT: Heap.HEADER_SIZE + FRAME_RETURN_SLOT,
        HANDLER_TARGET: Heap.HEADER_SIZE + HANDLER_TARGET,
        HANDLER_BINDING_SLOT: Heap.HEADER_SIZE + HANDLER_BINDING_SLOT,
        PROGRAM_REGISTER_COUNT: Heap.HEADER_SIZE + PROGRAM_REGISTER_COUNT,
        PROGRAM_ARGUMENTS_SLOT: Heap.HEADER_SIZE + PROGRAM_ARGUMENTS_SLOT,
        PROGRAM_THIS_SLOT: Heap.HEADER_SIZE + PROGRAM_THIS_SLOT,
        PROGRAM_SELF_BINDING_NAME: Heap.HEADER_SIZE + PROGRAM_SELF_BINDING_NAME,
        PROGRAM_FLAGS: Heap.HEADER_SIZE + PROGRAM_FLAGS,
        PROGRAM_BINDING_COUNT: Heap.HEADER_SIZE + PROGRAM_BINDING_COUNT,
        PROGRAM_METADATA: Heap.HEADER_SIZE + PROGRAM_METADATA,
        PROGRAM_RECORD_BYTES: Heap.HEADER_SIZE + PROGRAM_BYTES,
        BYTECODE_LENGTH: Heap.HEADER_SIZE + BYTECODE_LENGTH,
        BYTECODE_WORDS: Heap.HEADER_SIZE + BYTECODE_WORDS,
        BYTECODE_FIXED_BYTES: Heap.HEADER_SIZE + BYTECODE_WORDS,
        OBJECT_EXTENSIBLE: Heap.HEADER_SIZE + OBJECT_EXTENSIBLE,
        OBJECT_RESERVED: Heap.HEADER_SIZE + OBJECT_PROPERTY_INDEX,
        REGEXP_RECORD_BYTES: Heap.HEADER_SIZE + REGEXP_BYTES,
        BUFFER_VIEW_OFFSET: Heap.HEADER_SIZE + BUFFER_VIEW_OFFSET,
        BUFFER_VIEW_LENGTH: Heap.HEADER_SIZE + BUFFER_VIEW_LENGTH,
        BUFFER_VIEW_KIND: Heap.HEADER_SIZE + BUFFER_VIEW_KIND,
        BUFFER_VIEW_RECORD_BYTES: Heap.HEADER_SIZE + BUFFER_VIEW_BYTES,
        BUFFER_BACKING_LENGTH: Heap.HEADER_SIZE + BUFFER_BACKING_LENGTH,
        BUFFER_BACKING_DATA: Heap.HEADER_SIZE + BUFFER_BACKING_DATA,
        ARRAY_PROTOTYPE: Heap.HEADER_SIZE + ARRAY_PROTOTYPE,
        ARRAY_PROPERTY_HEAD: Heap.HEADER_SIZE + ARRAY_PROPERTIES,
        VECTOR_FIXED_BYTES: Heap.HEADER_SIZE + VECTOR_CELLS,
        NATIVE_FUNCTION_METADATA: Heap.HEADER_SIZE + FUNCTION_METADATA,
        FUNCTION_RECORD_BYTES: Heap.HEADER_SIZE + FUNCTION_BYTES,
        BYTECODE_FUNCTION_CLOSURE: Heap.HEADER_SIZE + FUNCTION_CLOSURE,
        BYTECODE_FUNCTION_PROGRAM: Heap.HEADER_SIZE + FUNCTION_METADATA,
        BYTECODE_FUNCTION_HOME_CONTEXT: Heap.HEADER_SIZE + FUNCTION_HOME_CONTEXT,
        PROPERTY_RESERVED: Heap.HEADER_SIZE + PROPERTY_SETTER,
        FRAME_FIXED_BYTES: Heap.HEADER_SIZE + FRAME_REGISTERS,
        ENGINE_EXIT_REASON: ENGINE_EXIT_REASON,
        ENGINE_PC: ENGINE_PC,
        ENGINE_RESULT: ENGINE_RESULT_CELL,
        ENGINE_INSTRUCTIONS: ENGINE_INSTRUCTIONS,
        ENGINE_HEAP_BUMP: ENGINE_HEAP_BUMP,
        ENGINE_HEAP_LIMIT: ENGINE_HEAP_LIMIT,
        ENGINE_CURRENT_FRAME: ENGINE_CURRENT_FRAME,
        ENGINE_CALL_REJECT_REASON: ENGINE_CALL_REJECT_REASON,
        ENGINE_FREE_FRAME: ENGINE_FREE_FRAME,
        PLATFORM_DLSYM_POINTER: Heap.HEADER_SIZE + PLATFORM_DLSYM_POINTER,
        PLATFORM_ARRAY_SLICE_POINTER: Heap.HEADER_SIZE + PLATFORM_ARRAY_SLICE_POINTER,
        PLATFORM_ARRAY_CONCAT_POINTER: Heap.HEADER_SIZE + PLATFORM_ARRAY_CONCAT_POINTER,
        PLATFORM_GETTIMEOFDAY_POINTER: Heap.HEADER_SIZE + PLATFORM_GETTIMEOFDAY_POINTER,
        PLATFORM_DATE_INTRINSIC_POINTER: Heap.HEADER_SIZE + PLATFORM_DATE_INTRINSIC_POINTER,
        PLATFORM_NUMERIC_PROPERTY_POINTER: Heap.HEADER_SIZE + PLATFORM_NUMERIC_PROPERTY_POINTER,
        PLATFORM_STRTOD_POINTER: Heap.HEADER_SIZE + PLATFORM_STRTOD_POINTER,
        PLATFORM_MALLOC_POINTER: Heap.HEADER_SIZE + PLATFORM_MALLOC_POINTER,
        PLATFORM_FREE_POINTER: Heap.HEADER_SIZE + PLATFORM_FREE_POINTER,
        PLATFORM_SNPRINTF_POINTER: Heap.HEADER_SIZE + PLATFORM_SNPRINTF_POINTER,
        OBJECT_RECORD_BYTES: Heap.HEADER_SIZE + OBJECT_BYTES,
        ARRAY_RECORD_BYTES: Heap.HEADER_SIZE + ARRAY_BYTES,
        HANDLER_RECORD_BYTES: Heap.HEADER_SIZE + HANDLER_BYTES,
        EXOTIC_OBJECT_NON_EXTENSIBLE: Records.ExoticObjectFlags.NON_EXTENSIBLE,
        PROGRAM_BINDING_NAMES: Heap.HEADER_SIZE + PROGRAM_BINDING_NAMES,
        PROGRAM_BINDING_NAMES_EDGE: 6,
        PROGRAM_DEBUG_EDGE: 7,
        PROGRAM_ACTIVATION_LAYOUT_EDGE: 8,
        PROGRAM_SELF_BINDING_NAME_EDGE: 9,
        PROGRAM_BINDING_INDEX_EDGE: 10,
        LEXICAL_LOOKUP_UNSUPPORTED: -1,
        ENVIRONMENT_SINGLE_BINDING_FLAG: Records.EnvironmentFlags.SINGLE_BINDING,
        ENVIRONMENT_IMMUTABLE_BINDING_FLAG: Records.EnvironmentFlags.IMMUTABLE_BINDING,
        CONTEXT_IMPLEMENTATION_FLAG: Records.ContextFlags.IMPLEMENTATION,
        ENVIRONMENT_PROVIDE_THIS_FLAG: Records.EnvironmentFlags.PROVIDE_THIS,
        ENVIRONMENT_DETACHED_ARGUMENTS_FLAG: Records.EnvironmentFlags.DETACHED_ARGUMENTS,
        HANDLER_LEXICAL_BINDING_FLAG: Records.HandlerFlags.LEXICAL_BINDING,
        ENVIRONMENT_FIXED_BYTES: Heap.HEADER_SIZE + ENVIRONMENT_CELLS,
        ARGUMENT_MAPPING_WORD_BITS: Records.ArgumentsLayout.MAPPING_WORD_BITS,
        BUFFER_BACKING_EXTERNAL_FLAG: Heap.BufferBackingPolicy.EXTERNAL,
        BUFFER_BACKING_POINTER: Heap.HEADER_SIZE + BUFFER_BACKING_POINTER,
        LARGE_BUFFER_BYTES: Heap.BufferBackingPolicy.LARGE_BYTES,
        MAXIMUM_BUFFER_BYTES: Heap.BufferBackingPolicy.MAXIMUM_BYTES,
        PLATFORM_CALLOC_POINTER: Heap.HEADER_SIZE + PLATFORM_CALLOC_POINTER,
        INITIAL_ARRAY_CAPACITY: INITIAL_ARRAY_CAPACITY,
        DENSE_ARRAY_GROWTH_FACTOR: DENSE_ARRAY_GROWTH_FACTOR,
        MAX_INITIAL_DENSE_ARRAY_CAPACITY: MAX_INITIAL_DENSE_ARRAY_CAPACITY,
        INITIAL_DENSE_ARRAY_BUDGET_SHIFT: INITIAL_DENSE_ARRAY_BUDGET_SHIFT,
        MAX_ARRAY_INDEX_DECIMAL_QUOTIENT: Math.floor((4294967295 - 1) / 10),
        MAX_ARRAY_INDEX_DECIMAL_REMAINDER: (4294967295 - 1) % 10,
        MAX_VECTOR_LENGTH: MAX_VECTOR_LENGTH,
        /* Logical UTF-16 length, independent of a flat backing allocation.
         * Rope length fields and kernel arithmetic use signed i32 values. */
        MAX_STRING_CODE_UNITS: 2147483647,
        STRING_FLAT_CONCAT_CODE_UNITS: 64,
        STRING_APPEND_TAIL_CODE_UNITS: 64,
        STRING_INITIAL_APPEND_CODE_UNITS: 8,
        RECORD_ALIGNMENT: Heap.RECORD_ALIGNMENT,
        PROPERTY_RECORD_SNAPSHOT_PIN: PROPERTY_RECORD_SNAPSHOT_PIN,
        PROPERTY_STORAGE_EPOCH_MASK: PROPERTY_STORAGE_EPOCH_MASK,
        PROPERTY_DESCRIPTOR_KEY: PROPERTY_DESCRIPTOR_KEY,
        PROPERTY_DESCRIPTOR_ATTRIBUTES: PROPERTY_DESCRIPTOR_ATTRIBUTES,
        PROPERTY_DESCRIPTOR_SETTER: PROPERTY_DESCRIPTOR_SETTER,
        PROPERTY_DESCRIPTOR_VALUE: PROPERTY_DESCRIPTOR_VALUE,
        HEAP_TYPE_PROPERTY_STORAGE: Heap.Types.PROPERTY_STORAGE,
        PROPERTY_STORAGE_LENGTH: Heap.HEADER_SIZE + PROPERTY_STORAGE_LENGTH,
        PROPERTY_STORAGE_CAPACITY: Heap.HEADER_SIZE + PROPERTY_STORAGE_CAPACITY,
        PROPERTY_STORAGE_LIVE_COUNT: Heap.HEADER_SIZE + PROPERTY_STORAGE_LIVE_COUNT,
        PROPERTY_STORAGE_HASH: Heap.HEADER_SIZE + PROPERTY_STORAGE_HASH,
        PROPERTY_STORAGE_ENTRIES: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES,
        PROPERTY_STORAGE_ENTRY_BYTES: PROPERTY_ENTRY_BYTES,
        PROPERTY_STORAGE_RECORD_BYTES: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES,
        PROPERTY_STORAGE_SINGLE_BYTES: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_BYTES,
        PROPERTY_STORAGE_PAIR_BYTES: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_BYTES * 2,
        PROGRAM_CALLABLE_RECORD_BYTES: (Heap.HEADER_SIZE + FUNCTION_BYTES) +
            (Heap.HEADER_SIZE + OBJECT_BYTES) +
            (Heap.HEADER_SIZE + PROPERTY_BYTES) * 2 +
            (Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_BYTES),
        RESTRICTED_FUNCTION_PROPERTY_BYTES: (Heap.HEADER_SIZE + PROPERTY_BYTES) * 2,
        ARGUMENTS_UNMAPPED_ENVIRONMENT: Records.ArgumentsLayout.UNMAPPED_ENVIRONMENT | 0,
        PROPERTY_STORAGE_INITIAL_CAPACITY: PROPERTY_STORAGE_INITIAL_CAPACITY,
        PROPERTY_STORAGE_KEY: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_KEY,
        PROPERTY_STORAGE_ATTRIBUTES: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_ATTRIBUTES,
        PROPERTY_STORAGE_PADDING: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_PADDING,
        PROPERTY_STORAGE_SETTER: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_SETTER,
        PROPERTY_STORAGE_VALUE: Heap.HEADER_SIZE + PROPERTY_STORAGE_ENTRIES + PROPERTY_ENTRY_VALUE,
        HEAP_WORD_BYTES: Heap.WORD_BYTES,
        HEAP_RECORD_ALIGNMENT: Heap.RECORD_ALIGNMENT,
        HEAP_TYPE_INTEGER_VECTOR: Heap.Types.INTEGER_VECTOR,
        HEAP_TYPE_CONSTANT_POOL: Heap.Types.CONSTANT_POOL,
        CONSTANT_POOL_LENGTH: Heap.HEADER_SIZE + CONSTANT_POOL_LENGTH,
        CONSTANT_POOL_EXECUTION_CACHE: Heap.HEADER_SIZE + CONSTANT_POOL_EXECUTION_CACHE,
        CONSTANT_POOL_TAGS: Heap.HEADER_SIZE + CONSTANT_POOL_TAGS,
        CONSTANT_POOL_PAYLOAD_BYTES: CONSTANT_POOL_PAYLOAD_BYTES,
        INTEGER_VECTOR_EXECUTION_CACHE: Heap.HEADER_SIZE + INTEGER_VECTOR_EXECUTION_CACHE,
        INTEGER_VECTOR_RESERVED: Heap.HEADER_SIZE + INTEGER_VECTOR_RESERVED,
        INTEGER_VECTOR_VALUES: Heap.HEADER_SIZE + INTEGER_VECTOR_VALUES,
        INTEGER_VECTOR_FIXED_BYTES: Heap.HEADER_SIZE + INTEGER_VECTOR_VALUES,
        HEAP_HEADER_BYTES: Heap.HEADER_SIZE,
        GC_MINIMUM_HEADROOM_BYTES: Heap.GCPolicy.MINIMUM_HEADROOM_BYTES,
        RECORD_ALIGNMENT_MASK: Heap.RECORD_ALIGNMENT - 1,
        HEAP_TYPE_FREE: Heap.Types.FREE,
        HEAP_TYPE_OBJECT: Heap.Types.OBJECT,
        HEAP_TYPE_ARRAY: Heap.Types.ARRAY,
        HEAP_TYPE_NATIVE_FUNCTION: Heap.Types.NATIVE_FUNCTION,
        HEAP_TYPE_BYTECODE_FUNCTION: Heap.Types.BYTECODE_FUNCTION,
        HEAP_TYPE_ENVIRONMENT: Heap.Types.ENVIRONMENT,
        HEAP_TYPE_STRING: Heap.Types.STRING,
        HEAP_TYPE_REGEXP: Heap.Types.REGEXP,
        HEAP_TYPE_BUFFER_VIEW: Heap.Types.BUFFER_VIEW,
        HEAP_TYPE_BUFFER_BACKING: Heap.Types.BUFFER_BACKING,
        HEAP_TYPE_ROOT_SLOT: Heap.Types.ROOT_SLOT,
        HEAP_TYPE_VALUE_VECTOR: Heap.Types.VALUE_VECTOR,
        HEAP_TYPE_FRAME: Heap.Types.FRAME,
        HEAP_TYPE_PROGRAM: Heap.Types.PROGRAM,
        HEAP_TYPE_CONTEXT: Heap.Types.CONTEXT,
        HEAP_TYPE_HANDLER: Heap.Types.HANDLER,
        HEAP_TYPE_ENGINE_STATE: Heap.Types.ENGINE_STATE,
        VALUE_TAG_REFERENCE: ValueCells.Tags.REFERENCE,
        VALUE_TAG_INT32: ValueCells.Tags.INT32,
        VALUE_TAG_UNDEFINED: ValueCells.Tags.UNDEFINED,
        VALUE_CELL_REFERENCE: ValueCells.KernelConstants.VALUE_CELL_LOW,
        VALUE_CELL_BYTES: CELL_BYTES,
        PROPERTY_ATTRIBUTE_ACCESSOR: ATTR_ACCESSOR,
        OBJECT_PROTOTYPE: Heap.HEADER_SIZE + OBJECT_PROTOTYPE,
        ARRAY_ELEMENTS: Heap.HEADER_SIZE + ARRAY_ELEMENTS,
        ARRAY_RESERVED: Heap.HEADER_SIZE + ARRAY_RESERVED,
        ARRAY_LENGTH: Heap.HEADER_SIZE + ARRAY_LENGTH,
        ARRAY_INDEXED_DESCRIPTORS: Heap.HEADER_SIZE + ARRAY_INDEXED_DESCRIPTORS,
        FUNCTION_CLOSURE: Heap.HEADER_SIZE + FUNCTION_CLOSURE,
        FUNCTION_METADATA: Heap.HEADER_SIZE + FUNCTION_METADATA,
        FUNCTION_HOME_CONTEXT: Heap.HEADER_SIZE + FUNCTION_HOME_CONTEXT,
        FUNCTION_GC_NEXT: Heap.HEADER_SIZE + FUNCTION_GC_NEXT,
        ENVIRONMENT_PARENT: Heap.HEADER_SIZE + ENVIRONMENT_PARENT,
        ENVIRONMENT_COUNT: Heap.HEADER_SIZE + ENVIRONMENT_COUNT,
        ENVIRONMENT_PROGRAM: Heap.HEADER_SIZE + ENVIRONMENT_PROGRAM,
        ENVIRONMENT_RESERVED: Heap.HEADER_SIZE + ENVIRONMENT_RESERVED,
        ENVIRONMENT_ARGUMENT_MAP: Heap.HEADER_SIZE + ENVIRONMENT_ARGUMENT_MAP,
        ENVIRONMENT_PADDING: Heap.HEADER_SIZE + ENVIRONMENT_PADDING,
        ENVIRONMENT_CELLS: Heap.HEADER_SIZE + ENVIRONMENT_CELLS,
        HANDLER_RESERVED: Heap.HEADER_SIZE + HANDLER_RESERVED,
        REGEXP_PATTERN: Heap.HEADER_SIZE + REGEXP_PATTERN,
        REGEXP_FLAGS: Heap.HEADER_SIZE + REGEXP_FLAGS,
        REGEXP_PROTOTYPE: Heap.HEADER_SIZE + REGEXP_PROTOTYPE,
        REGEXP_PROPERTY_HEAD: Heap.HEADER_SIZE + REGEXP_PROPERTIES,
        BUFFER_VIEW_BACKING: Heap.HEADER_SIZE + BUFFER_VIEW_BACKING,
        BUFFER_VIEW_PROTOTYPE: Heap.HEADER_SIZE + BUFFER_VIEW_PROTOTYPE,
        BUFFER_VIEW_PROPERTY_HEAD: Heap.HEADER_SIZE + BUFFER_VIEW_PROPERTIES,
        BUFFER_BACKING_METADATA: Heap.HEADER_SIZE + BUFFER_BACKING_METADATA,
        VECTOR_LENGTH: Heap.HEADER_SIZE + VECTOR_LENGTH,
        VECTOR_CAPACITY: Heap.HEADER_SIZE + VECTOR_CAPACITY,
        VECTOR_CELLS: Heap.HEADER_SIZE + VECTOR_CELLS,
        FRAME_PROGRAM: Heap.HEADER_SIZE + FRAME_PROGRAM,
        FRAME_ENVIRONMENT: Heap.HEADER_SIZE + FRAME_ENVIRONMENT,
        FRAME_CALLER: Heap.HEADER_SIZE + FRAME_CALLER,
        FRAME_REGISTER_COUNT: Heap.HEADER_SIZE + FRAME_REGISTER_COUNT,
        FRAME_HANDLER: Heap.HEADER_SIZE + FRAME_HANDLER,
        FRAME_CONTEXT: Heap.HEADER_SIZE + FRAME_CONTEXT,
        FRAME_CALLABLE: Heap.HEADER_SIZE + FRAME_CALLABLE,
        FRAME_INCOMING_COUNT: Heap.HEADER_SIZE + FRAME_INCOMING_COUNT,
        FRAME_INCOMING_DESCRIPTORS: Heap.HEADER_SIZE + FRAME_INCOMING_DESCRIPTORS,
        FRAME_INCOMING_OFFSET: Heap.HEADER_SIZE + FRAME_INCOMING_OFFSET,
        FRAME_REGISTERS: Heap.HEADER_SIZE + FRAME_REGISTERS,
        PROGRAM_BYTECODE: Heap.HEADER_SIZE + PROGRAM_BYTECODE,
        PROGRAM_CONSTANTS: Heap.HEADER_SIZE + PROGRAM_CONSTANTS,
        PROGRAM_CONSTANT_REGISTERS: Heap.HEADER_SIZE + PROGRAM_CONSTANT_REGISTERS,
        PROGRAM_BINDING_REGISTERS: Heap.HEADER_SIZE + PROGRAM_BINDING_REGISTERS,
        PROGRAM_PARAMETER_SLOTS: Heap.HEADER_SIZE + PROGRAM_PARAMETER_SLOTS,
        PROGRAM_SOURCE: Heap.HEADER_SIZE + PROGRAM_SOURCE,
        PROGRAM_DEBUG_REFERENCE: Heap.HEADER_SIZE + PROGRAM_DEBUG_REFERENCE,
        PROGRAM_ACTIVATION_LAYOUT: Heap.HEADER_SIZE + PROGRAM_ACTIVATION_LAYOUT,
        ACTIVATION_REGISTERS: Heap.HEADER_SIZE + VECTOR_CELLS +
            Records.ActivationLayout.REGISTERS * CELL_BYTES + ValueCells.KernelConstants.VALUE_CELL_LOW,
        ACTIVATION_PARAMETER_OFFSETS: Heap.HEADER_SIZE + VECTOR_CELLS +
            Records.ActivationLayout.PARAMETER_OFFSETS * CELL_BYTES + ValueCells.KernelConstants.VALUE_CELL_LOW,
        ACTIVATION_THIS_OFFSET: Heap.HEADER_SIZE + VECTOR_CELLS +
            Records.ActivationLayout.THIS_OFFSET * CELL_BYTES + ValueCells.KernelConstants.VALUE_CELL_LOW,
        ACTIVATION_ARGUMENTS_OFFSET: Heap.HEADER_SIZE + VECTOR_CELLS +
            Records.ActivationLayout.ARGUMENTS_OFFSET * CELL_BYTES + ValueCells.KernelConstants.VALUE_CELL_LOW,
        PROGRAM_BINDING_INDEX: Heap.HEADER_SIZE + PROGRAM_BINDING_INDEX,
        PROGRAM_RESERVED: Heap.HEADER_SIZE + PROGRAM_RESERVED,
        PROGRAM_BINDING_INDEX_MINIMUM_NAMES: PROGRAM_BINDING_INDEX_MINIMUM_NAMES,
        CONTEXT_GLOBAL: Heap.HEADER_SIZE + CONTEXT_GLOBAL,
        CONTEXT_ACTIVE_FRAME: Heap.HEADER_SIZE + CONTEXT_ACTIVE_FRAME,
        CONTEXT_FLAGS: Heap.HEADER_SIZE + CONTEXT_FLAGS,
        CONTEXT_NEXT: Heap.HEADER_SIZE + CONTEXT_NEXT,
        HANDLER_NEXT: Heap.HEADER_SIZE + HANDLER_NEXT,
        ENGINE_RECORD_CURRENT_FRAME: Heap.HEADER_SIZE + ENGINE_CURRENT_FRAME,
        ENGINE_RECORD_GC_ROOT: Heap.HEADER_SIZE + ENGINE_GC_ROOT,
        ENGINE_RECORD_GC_CONTEXT_HEAD: Heap.HEADER_SIZE + ENGINE_GC_CONTEXT_HEAD,
        ENGINE_RECORD_GC_NATIVE_FUNCTION_HEAD: Heap.HEADER_SIZE + ENGINE_GC_NATIVE_FUNCTION_HEAD,
        ENGINE_RECORD_GC_ROOT_SLOT_HEAD: Heap.HEADER_SIZE + ENGINE_GC_ROOT_SLOT_HEAD,
        ROOT_SLOT_NEXT: Heap.HEADER_SIZE + ROOT_SLOT_NEXT,
        HEAP_LAST_RECORD_TYPE: Heap.LastRecordType,
        HEAP_TYPE_PROPERTY_INDEX: Heap.Types.PROPERTY_INDEX,
        OBJECT_PROPERTY_INDEX: Heap.HEADER_SIZE + OBJECT_PROPERTY_INDEX,
        PROPERTY_INDEX_HEAD: Heap.HEADER_SIZE + PROPERTY_INDEX_HEAD,
        PROPERTY_INDEX_VERSION: Heap.HEADER_SIZE + PROPERTY_INDEX_VERSION,
        PROPERTY_INDEX_COUNT: Heap.HEADER_SIZE + PROPERTY_INDEX_COUNT,
        PROPERTY_INDEX_CAPACITY: Heap.HEADER_SIZE + PROPERTY_INDEX_CAPACITY,
        PROPERTY_INDEX_SLOTS: Heap.HEADER_SIZE + PROPERTY_INDEX_SLOTS,
        PROPERTY_INDEX_RECORD_BYTES: Heap.HEADER_SIZE + PROPERTY_INDEX_SLOTS,
        PROPERTY_INDEX_MINIMUM_PROPERTIES: PROPERTY_INDEX_MINIMUM_PROPERTIES,
        PROPERTY_INDEX_MINIMUM_PROTOTYPE_PROPERTIES: PROPERTY_INDEX_MINIMUM_PROTOTYPE_PROPERTIES,
        PROPERTY_INDEX_UNAVAILABLE: -1,
        PLATFORM_MEMSET_POINTER: Heap.HEADER_SIZE + PLATFORM_MEMSET_POINTER,
        HEAP_TYPE_BYTECODE: Heap.Types.BYTECODE,
        BYTECODE_COMPACT_FLAG: BYTECODE_COMPACT_FLAG,
        BYTECODE_COMPACT8_FLAG: BYTECODE_COMPACT8_FLAG,
        BYTECODE_BACKED_FLAG: BYTECODE_BACKED_FLAG,
        BYTECODE_STORAGE_FLAG_MASK: BYTECODE_STORAGE_FLAG_MASK,
        BYTECODE_BACKING: Heap.HEADER_SIZE + BYTECODE_BACKING,
        VECTOR_BACKED_FLAG: VECTOR_BACKED_FLAG,
        VECTOR_BACKING: Heap.HEADER_SIZE + VECTOR_BACKING,
        BACKED_PROGRAM_DATA_RECORD_BYTES: BACKED_PROGRAM_DATA_RECORD_BYTES,
        BYTECODE_WIDE_COUNT_SHIFT: BYTECODE_WIDE_COUNT_SHIFT,
        BYTECODE_PACKED8_MINUS_ONE: BYTECODE_PACKED8_MINUS_ONE,
        BYTECODE_PACKED8_WIDE: BYTECODE_PACKED8_WIDE,
        BYTECODE_PACKED_UNIT_BYTES: BYTECODE_PACKED_UNIT_BYTES,
        BYTECODE_PACKED_MINUS_ONE: BYTECODE_PACKED_MINUS_ONE,
        BYTECODE_PACKED_WIDE: BYTECODE_PACKED_WIDE,
        BYTECODE_WIDE_ENTRY_WORDS: BYTECODE_WIDE_ENTRY_WORDS,
        BYTECODE_EXECUTION_CACHE: Heap.HEADER_SIZE + BYTECODE_EXECUTION_CACHE,
        ENGINE_OPCODE_COUNT: ENGINE_OPCODE_COUNT,
        ENGINE_OPCODE_TAG_STRIDE: ENGINE_OPCODE_TAG_STRIDE,
        ENGINE_OPCODE_TAG_COUNT: ENGINE_OPCODE_TAG_COUNT,
        ENGINE_OPCODE_LEFT_TAG_BASE: ENGINE_OPCODE_LEFT_TAG_BASE,
        ENGINE_OPCODE_RIGHT_TAG_BASE: ENGINE_OPCODE_RIGHT_TAG_BASE,
        RECORD_TYPE: Heap.HeaderFields.TYPE,
        RECORD_SIZE: Heap.HeaderFields.SIZE,
        RECORD_MARK: Heap.HeaderFields.MARK,
        RECORD_FLAGS: Heap.HeaderFields.FLAGS,
        HEAP_TYPE_PROPERTY: Heap.Types.PROPERTY,
        PROPERTY_RECORD_BYTES: Heap.HEADER_SIZE + PROPERTY_BYTES,
        PROPERTY_NEXT: Heap.HEADER_SIZE + PROPERTY_NEXT,
        PROPERTY_KEY: Heap.HEADER_SIZE + PROPERTY_KEY,
        PROPERTY_ATTRIBUTES: Heap.HEADER_SIZE + PROPERTY_ATTRIBUTES,
        PROPERTY_SETTER: Heap.HEADER_SIZE + PROPERTY_SETTER,
        PROPERTY_VALUE: Heap.HEADER_SIZE + PROPERTY_VALUE,
        PROPERTY_ENUMERABLE: ATTR_ENUMERABLE,
        OBJECT_PROPERTY_HEAD: Heap.HEADER_SIZE + OBJECT_PROPERTIES,
        VALUE_CELL_TAG: ValueCells.KernelConstants.VALUE_CELL_TAG,
        VALUE_CELL_LOW: ValueCells.KernelConstants.VALUE_CELL_LOW,
        VALUE_CELL_INT32: ValueCells.KernelConstants.VALUE_CELL_INT32,
        VALUE_CELL_HIGH: ValueCells.KernelConstants.VALUE_CELL_HIGH,
        VALUE_CELL_AUX: ValueCells.KernelConstants.VALUE_CELL_AUX,
        ENGINE_SCRATCH_LEFT: ENGINE_SCRATCH_LEFT,
        ENGINE_SCRATCH_RIGHT: ENGINE_SCRATCH_RIGHT,
        ENGINE_PLATFORM_SERVICES: ENGINE_PLATFORM_SERVICES,
        ENGINE_RECORD_PLATFORM_SERVICES: Heap.HEADER_SIZE + ENGINE_PLATFORM_SERVICES,
        ENGINE_OPCODE_COUNTS: ENGINE_OPCODE_COUNTS,
        ENGINE_CLOCK_SECONDS: ENGINE_CLOCK_SECONDS,
        ENGINE_CLOCK_MICROSECONDS: ENGINE_CLOCK_MICROSECONDS,
        ENGINE_NATIVE_REGION_END: ENGINE_NATIVE_REGION_END,
        ENGINE_NATIVE_FREE_REGION: ENGINE_NATIVE_FREE_REGION,
        ENGINE_NATIVE_TAIL_BUMP: ENGINE_NATIVE_TAIL_BUMP,
        ENGINE_NATIVE_TAIL_LIMIT: ENGINE_NATIVE_TAIL_LIMIT,
        ENGINE_NATIVE_MAX_LIMIT: ENGINE_NATIVE_MAX_LIMIT,
        ENGINE_NATIVE_REGION_ACTIVE: ENGINE_NATIVE_REGION_ACTIVE,
        ENGINE_ALLOCATION_FAILED: ENGINE_ALLOCATION_FAILED,
        ENGINE_ALLOCATION_REQUEST_BYTES: ENGINE_ALLOCATION_REQUEST_BYTES,
        ENGINE_NATIVE_RETIRED_REGION: ENGINE_NATIVE_RETIRED_REGION,
        ENGINE_PROPERTY_CACHE_PRIMARY_SLOT: ENGINE_PROPERTY_CACHE_PRIMARY_SLOT,
        ENGINE_PROPERTY_CACHE_SECONDARY_SLOT: ENGINE_PROPERTY_CACHE_SECONDARY_SLOT,
        PROPERTY_CACHE_ENTRY_BYTES: PROPERTY_CACHE_ENTRY_BYTES,
        PROPERTY_CACHE_ENTRY_COUNT: PROPERTY_CACHE_ENTRY_COUNT,
        ENGINE_GC_GENERATION: ENGINE_GC_GENERATION,
        ENGINE_GC_STACK_BASE: ENGINE_GC_STACK_BASE,
        ENGINE_GC_STACK_LIMIT: ENGINE_GC_STACK_LIMIT,
        ENGINE_GC_COLLECTIONS: ENGINE_GC_COLLECTIONS,
        ENGINE_GC_ROOT: ENGINE_GC_ROOT,
        ENGINE_GC_CONTEXT_HEAD: ENGINE_GC_CONTEXT_HEAD,
        ENGINE_GC_NATIVE_FUNCTION_HEAD: ENGINE_GC_NATIVE_FUNCTION_HEAD,
        ENGINE_GC_ROOT_SLOT_HEAD: ENGINE_GC_ROOT_SLOT_HEAD,
        ENGINE_GC_MARK_US: ENGINE_GC_MARK_US,
        ENGINE_GC_SWEEP_US: ENGINE_GC_SWEEP_US,
        ENGINE_GC_INDEX_US: ENGINE_GC_INDEX_US,
        ENGINE_GC_TOTAL_US: ENGINE_GC_TOTAL_US,
        ENGINE_GC_MAX_PAUSE_US: ENGINE_GC_MAX_PAUSE_US,
        ENGINE_GC_LIVE_BYTES: ENGINE_GC_LIVE_BYTES,
        ENGINE_GC_STRESS_INTERVAL: ENGINE_GC_STRESS_INTERVAL,
        ENGINE_GC_STRESS_REMAINING: ENGINE_GC_STRESS_REMAINING,
        ENGINE_FREE_INDEX_VALID: ENGINE_FREE_INDEX_VALID,
        ENGINE_FREE_BIN_SUMMARY: ENGINE_FREE_BIN_SUMMARY,
        ENGINE_RESERVE_FREE_BIN_SUMMARY: ENGINE_RESERVE_FREE_BIN_SUMMARY,
        ENGINE_FREE_BIN_BITMAP: ENGINE_FREE_BIN_BITMAP,
        ENGINE_FREE_BIN_HEADS: ENGINE_FREE_BIN_HEADS,
        ENGINE_RANDOM_STATE: ENGINE_RANDOM_STATE,
        ENGINE_EXTERNAL_BUFFER_BYTES: ENGINE_EXTERNAL_BUFFER_BYTES,
        ENGINE_EXTERNAL_BUFFER_THRESHOLD: ENGINE_EXTERNAL_BUFFER_THRESHOLD,
        ENGINE_EXTERNAL_BUFFER_REQUEST: ENGINE_EXTERNAL_BUFFER_REQUEST,
        FREE_REGION_PREVIOUS: FREE_REGION_PREVIOUS,
        FREE_BIN_NEXT: FREE_BIN_NEXT,
        FREE_BIN_PREVIOUS: FREE_BIN_PREVIOUS,
        NATIVE_FREE_SMALL_MAX: NATIVE_FREE_SMALL_MAX,
        NATIVE_FREE_SMALL_COUNT: NATIVE_FREE_SMALL_COUNT,
        NATIVE_FREE_LARGE_MIN_SHIFT: NATIVE_FREE_LARGE_MIN_SHIFT,
        NATIVE_FREE_SUBCLASS_BITS: NATIVE_FREE_SUBCLASS_BITS,
        NATIVE_FREE_SUBCLASS_COUNT: NATIVE_FREE_SUBCLASS_COUNT,
        NATIVE_FREE_BIN_COUNT: NATIVE_FREE_BIN_COUNT,
        NATIVE_FREE_BITMAP_WORDS: NATIVE_FREE_BITMAP_WORDS,
        NATIVE_FREE_DOMAIN_COUNT: NATIVE_FREE_DOMAIN_COUNT,
        NATIVE_FREE_ORDINARY_DOMAIN: 0,
        NATIVE_FREE_RESERVED_DOMAIN: 1,
        NATIVE_FREE_DOMAIN_BIN_STRIDE: NATIVE_FREE_DOMAIN_BIN_STRIDE,
        GC_STRESS_DEFAULT_INTERVAL: GC_STRESS_DEFAULT_INTERVAL,
        HEAP_FIRST_RECORD: Heap.FIRST_RECORD,
        MIN_NATIVE_REGION_BYTES: MIN_NATIVE_REGION_BYTES,
        PREFERRED_NATIVE_REGION_BYTES: 64 * 1024,
        NATIVE_LARGE_SPAN_RESERVE_SHIFT: 3,
        STRING_ROPE_FLAG: STRING_ROPE_FLAG,
        STRING_LATIN1_FLAG: STRING_LATIN1_FLAG,
        VECTOR_SHARED_METADATA_FLAG: VECTOR_SHARED_METADATA_FLAG,
        STRING_SLICE_FLAG: STRING_SLICE_FLAG,
        STRING_KEY_HASH_FLAG: STRING_KEY_HASH_FLAG,
        STRING_FOREST_FLAG: STRING_FOREST_FLAG,
        STRING_APPEND_FLAG: STRING_APPEND_FLAG,
        STRING_APPEND_BACKING_FLAG: STRING_APPEND_BACKING_FLAG,
        STRING_HASH_OFFSET_BASIS: STRING_HASH_OFFSET_BASIS,
        STRING_HASH_PRIME: STRING_HASH_PRIME,
        STRING_SLICE_BACKING: Heap.HEADER_SIZE + STRING_SLICE_BACKING,
        STRING_SLICE_START: Heap.HEADER_SIZE + STRING_SLICE_START,
        STRING_SLICE_RECORD_BYTES: Heap.HEADER_SIZE + STRING_SLICE_START + 4,
        STRING_ROPE_RECORD_BYTES:
            Heap.HEADER_SIZE + ((STRING_ROPE_DEPTH + 4 + 7) & -8),
        STRING_ROPE_LEFT: Heap.HEADER_SIZE + STRING_ROPE_LEFT,
        STRING_ROPE_RIGHT: Heap.HEADER_SIZE + STRING_ROPE_RIGHT,
        STRING_ROPE_DEPTH: Heap.HEADER_SIZE + STRING_ROPE_DEPTH
    };

    Records.prototype.makeHandle = function (runtime, address) {
        this.heap.requireRecord(address);
        return {ownerRuntime: runtime, heapAddress: address};
    };

    Records.prototype.addressOf = function (handle) {
        if (!handle || !handle.heapAddress) {
            throw new TypeError("value is not a guest heap handle");
        }
        return this.heap.requireRecord(handle.heapAddress);
    };

    var stringHashStep = StringHash.step;
    Records.stringHashStep = stringHashStep;

    Records.prototype.allocateString = function (value) {
        value = String(value);
        /* Select a lossless storage width. Hashes are computed only on demand.
         * Code-unit indexing/length never change. Wide strings, including
         * unpaired surrogates, retain their exact UTF-16 representation. */
        var index = 0;
        var latin1 = true;
        while (index < value.length) {
            var code = value.charCodeAt(index);
            if (code > 255) latin1 = false;
            index++;
        }
        var unitBytes = latin1 ? 1 : 2;
        var address = this.heap.allocateRecord(
            Heap.Types.STRING, STRING_CHARS + value.length * unitBytes);
        this.heap.writeTrustedFieldU32(address, STRING_LENGTH, value.length,
                                      Heap.Types.STRING);
        if (latin1) {
            this.heap.setFlags(address, STRING_LATIN1_FLAG);
            this.heap.writeStringFieldLatin1(address, STRING_CHARS, value,
                                             Heap.Types.STRING);
        } else {
            this.heap.writeStringFieldUTF16LE(address, STRING_CHARS, value,
                                             Heap.Types.STRING);
        }
        this.heap.writeTrustedFieldU32(address, STRING_HASH, 0, Heap.Types.STRING);
        return address;
    };

    Records.prototype.stringLength = function (address) {
        return this.heap.readTrustedFieldU32(address, STRING_LENGTH, Heap.Types.STRING);
    };

    /* An immutable view retains its backing through the ordinary GC graph.
     * Normalize nested views here so character lookup never walks a chain of
     * source nesting levels. Offsets and lengths are UTF-16 code units. */
    Records.prototype.allocateStringSlice = function (backing, start, length) {
        if (start < 0 || length < 0 || start !== Math.floor(start) ||
                length !== Math.floor(length) ||
                start + length > this.stringLength(backing)) {
            throw new RangeError("string slice is out of bounds");
        }
        if (start === 0 && length === this.stringLength(backing)) return backing;
        while (this.stringIsSlice(backing)) {
            start += this.stringSliceStart(backing);
            backing = this.stringSliceBacking(backing);
        }
        /* Like ropes, views have no precomputed hash. Equality compares code
         * units. The new view starts without a canonical cached hash. */
        var address = this.heap.allocateRecordWords(Heap.Types.STRING,
            STRING_SLICE_START + 4, length, 0, backing, start);
        this.heap.setFlags(address, STRING_SLICE_FLAG);
        return address;
    };

    Records.prototype.stringIsSlice = function (address) {
        this.heap.requireRecord(address, Heap.Types.STRING);
        return !!(this.heap.flags(address) & STRING_SLICE_FLAG);
    };

    Records.prototype.stringSliceBacking = function (address) {
        return this.heap.readTrustedFieldU32(
            address, STRING_SLICE_BACKING, Heap.Types.STRING);
    };

    Records.prototype.stringSliceStart = function (address) {
        return this.heap.readTrustedFieldU32(
            address, STRING_SLICE_START, Heap.Types.STRING);
    };

    Records.prototype.flatStringIndexOf = function (haystack, needle) {
        return this.findPreparedFlatString(
            this.prepareFlatStringSearch(haystack),
            this.prepareFlatStringSearch(needle));
    };

    /* Borrowed metadata for a synchronous batch of immutable backing searches.
     * The caller must keep records live and must discard a descriptor when
     * converting its record into a view. Memory offsets remain relative to
     * the heap, not absolute native pointers. Search ranges are still checked
     * by the memory layer on every search. */
    Records.prototype.prepareFlatStringSearch = function (address) {
        this.heap.requireRecord(address, Heap.Types.STRING);
        var flags = this.heap.flags(address);
        if (flags & (STRING_ROPE_FLAG | STRING_SLICE_FLAG)) {
            throw new TypeError("flat string search requires flat backings");
        }
        return {address: address, length: this.stringLength(address),
            characters: this.heap.trustedPayloadAddress(address, STRING_CHARS),
            latin1: !!(flags & STRING_LATIN1_FLAG), text: null};
    };

    Records.prototype.findPreparedFlatString = function (haystack, needle) {
        if (needle.length > haystack.length) return -1;
        /* Native hosts have bulk memmem. Emulated memory otherwise performs
         * a byte-accessor call for every comparison; decode each immutable
         * prepared span once and use the existing exact UTF-16 search below. */
        if (haystack.latin1 && needle.latin1 && this.heap.memory.host.isMMVM) {
            return this.heap.memory.findBytes(
                haystack.characters, haystack.length,
                needle.characters, needle.length);
        }
        if (haystack.text === null) haystack.text = this.readString(haystack.address);
        if (needle.text === null) needle.text = this.readString(needle.address);
        return haystack.text.indexOf(needle.text);
    };

    /* Snapshot finalization may replace a flat backing without changing the
     * string's address or observable value. Keep its allocation size: other
     * heap records and native references must not move. Clear the unused
     * payload rather than leaving an invisible copy of the old characters.
     * The caller has matched the complete text against this backing range. */
    Records.prototype.shareStringBackingInPlace = function (address, backing, start) {
        var length = this.stringLength(address);
        var payloadBytes = this.heap.recordSize(address) - Heap.HEADER_SIZE;
        if (address === backing || this.stringIsSlice(address) ||
                this.stringIsRope(address) || this.stringIsSlice(backing) ||
                this.stringIsRope(backing) ||
                payloadBytes < STRING_SLICE_START + 4 ||
                start < 0 || start + length > this.stringLength(backing)) {
            throw new RangeError("invalid shared string backing");
        }
        this.heap.writeTrustedFieldU32(address, STRING_SLICE_BACKING, backing);
        this.heap.writeTrustedFieldU32(address, STRING_SLICE_START, start);
        var offset = STRING_SLICE_START + 4;
        if (offset < payloadBytes) {
            /* No references live in the retired flat character storage.
             * Clear it as one checked memory range, not one VM operation
             * per word. Native and emulated heaps share this operation. */
            this.heap.memory.fill(this.heap.trustedPayloadAddress(address, offset),
                                  payloadBytes - offset, 0);
        }
        this.heap.setFlags(address, STRING_SLICE_FLAG |
            (this.heap.flags(address) & STRING_KEY_HASH_FLAG));
    };

    Records.prototype.stringHash = function (address) {
        if (this.heap.flags(address) & STRING_KEY_HASH_FLAG) {
            return this.heap.readTrustedFieldU32(address, STRING_HASH, Heap.Types.STRING);
        }
        this.heap.requireRecord(address, Heap.Types.STRING);
        if (!this.stringHashKernel) {
            this.stringHashKernel = compilePropertyStorageKernel(
                "stringKeyHashKernel", this.heap.memory);
        }
        return this.stringHashKernel(this.heap.memory, 0, address) >>> 0;
    };

    Records.prototype.stringIsRope = function (address) {
        this.heap.requireRecord(address, Heap.Types.STRING);
        return !!(this.heap.flags(address) & STRING_ROPE_FLAG);
    };

    Records.prototype.stringIsLatin1 = function (address) {
        this.heap.requireRecord(address, Heap.Types.STRING);
        return !!(this.heap.flags(address) & STRING_LATIN1_FLAG);
    };

    Records.prototype.stringRopeLeft = function (address) {
        return this.heap.readTrustedFieldU32(
            address, STRING_ROPE_LEFT, Heap.Types.STRING);
    };

    Records.prototype.stringRopeRight = function (address) {
        return this.heap.readTrustedFieldU32(
            address, STRING_ROPE_RIGHT, Heap.Types.STRING);
    };

    /* APPEND roots expose only this prefix of their right backing. Its
     * written high-water mark can grow, but this root's length never does. */
    Records.prototype.stringRopeRightLength = function (address) {
        return this.stringLength(address) - this.stringLength(this.stringRopeLeft(address));
    };

    Records.prototype.stringRopeDepth = function (address) {
        if (!this.stringIsRope(address)) return 0;
        return this.heap.readTrustedFieldU32(
            address, STRING_ROPE_DEPTH, Heap.Types.STRING);
    };

    Records.prototype.stringCharacterCodeUnit = function (address, index) {
        var length = this.stringLength(address);
        if (index < 0 || index >= length || index !== Math.floor(index)) {
            throw new RangeError("string character index is out of bounds");
        }
        var flags = this.heap.flags(address);
        while (flags & (STRING_ROPE_FLAG | STRING_SLICE_FLAG)) {
            if (flags & STRING_SLICE_FLAG) {
                index += this.stringSliceStart(address);
                address = this.stringSliceBacking(address);
                flags = this.heap.flags(address);
                continue;
            }
            var left = this.stringRopeLeft(address);
            var leftLength = this.stringLength(left);
            if (index < leftLength) address = left;
            else {
                index -= leftLength;
                address = this.stringRopeRight(address);
            }
            flags = this.heap.flags(address);
        }
        if (flags & STRING_LATIN1_FLAG) {
            return this.heap.readTrustedFieldU8(
                address, STRING_CHARS + index, Heap.Types.STRING);
        }
        var low = this.heap.readTrustedFieldU8(
            address, STRING_CHARS + index * 2, Heap.Types.STRING);
        var high = this.heap.readTrustedFieldU8(
            address, STRING_CHARS + index * 2 + 1, Heap.Types.STRING);
        return low | (high << 8);
    };

    Records.prototype.readString = function (address) {
        var length = this.stringLength(address);
        var start = 0, chunk = "", chunks = null, pending = null;
        if (!length) return chunk;
        /* Short names keep the allocation-free decoder. Large values batch
         * code units into one fromCharCode call per bounded chunk instead of
         * constructing a temporary one-character string for every unit.
         * Reuse the full array between chunks; only the final partial chunk
         * changes its length. This also spans small rope leaves. */
        var units = length >= STRING_DECODE_CHUNK_UNITS ? [] : null;
        var unitCount = 0;
        /* Resolve immutable views once per span, not once per character.
         * The explicit stack handles slices crossing rope branches without
         * consuming the host call stack. Chunks bound concatenation work on
         * older hosts which eagerly copy strings instead of building ropes. */
        while (true) {
            this.heap.requireRecord(address, Heap.Types.STRING);
            if (start < 0 || start + length > this.stringLength(address)) {
                throw new RangeError("string decode span is out of bounds");
            }
            var flags = this.heap.flags(address);
            if (flags & STRING_SLICE_FLAG) {
                start += this.stringSliceStart(address);
                address = this.stringSliceBacking(address);
                continue;
            }
            if (flags & STRING_ROPE_FLAG) {
                var left = this.stringRopeLeft(address);
                var leftLength = this.stringLength(left);
                if (start >= leftLength) {
                    start -= leftLength;
                    address = this.stringRopeRight(address);
                    continue;
                }
                var leftCount = Math.min(length, leftLength - start);
                if (leftCount < length) {
                    if (!pending) pending = [];
                    pending.push(this.stringRopeRight(address), 0, length - leftCount);
                }
                address = left;
                length = leftCount;
                continue;
            }
            var unitBytes = flags & STRING_LATIN1_FLAG ? 1 : 2;
            var characters = this.heap.checkPayload(address,
                STRING_CHARS + start * unitBytes, length * unitBytes, Heap.Types.STRING);
            var end = characters + length * unitBytes;
            while (characters < end) {
                var code = this.heap.memory.readU8Trusted(characters++);
                if (unitBytes === 2) code |= this.heap.memory.readU8Trusted(characters++) << 8;
                if (units) {
                    units[unitCount++] = code;
                    if (unitCount === STRING_DECODE_CHUNK_UNITS) {
                        if (!chunks) chunks = [];
                        chunks.push(String.fromCharCode.apply(null, units));
                        unitCount = 0;
                    }
                } else chunk += String.fromCharCode(code);
            }
            if (!pending || !pending.length) break;
            length = pending.pop();
            start = pending.pop();
            address = pending.pop();
        }
        if (units && unitCount) {
            units.length = unitCount;
            chunk = String.fromCharCode.apply(null, units);
        }
        if (!chunks) return chunk;
        if (chunk.length) chunks.push(chunk);
        return chunks.join("");
    };

    Records.prototype.allocateObject = function (prototype) {
        return this.heap.allocateRecordWords(Heap.Types.OBJECT, OBJECT_BYTES,
                                              prototype || 0, 0, 1, 0);
    };

    Records.prototype.objectIsExtensible = function (address) {
        var type = this.heap.recordType(address);
        if (type === Heap.Types.OBJECT) {
            return !!this.heap.readTrustedFieldU32(
                address, OBJECT_EXTENSIBLE, Heap.Types.OBJECT);
        }
        return !(this.heap.flags(address) & Records.ExoticObjectFlags.NON_EXTENSIBLE);
    };

    Records.prototype.preventObjectExtensions = function (address) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.OBJECT) {
            this.heap.setFlags(address, this.heap.flags(address) | Records.ExoticObjectFlags.NON_EXTENSIBLE);
            return;
        }
        this.heap.writeTrustedFieldU32(
            address, OBJECT_EXTENSIBLE, 0, Heap.Types.OBJECT);
    };

    Records.prototype.objectPrototype = function (address) {
        var type = this.heap.recordType(address);
        if (type === Heap.Types.REGEXP) {
            return this.heap.readTrustedFieldU32(address, REGEXP_PROTOTYPE, type);
        }
        if (type === Heap.Types.BUFFER_VIEW) {
            return this.heap.readTrustedFieldU32(address, BUFFER_VIEW_PROTOTYPE, type);
        }
        return this.heap.readTrustedFieldU32(address, OBJECT_PROTOTYPE, type);
    };

    Records.prototype.setObjectPrototype = function (address, prototype) {
        if (prototype) this.heap.requireRecord(prototype);
        var type = this.heap.recordType(address);
        this.heap.writeTrustedFieldU32(address,
            type === Heap.Types.REGEXP ? REGEXP_PROTOTYPE :
            type === Heap.Types.BUFFER_VIEW ? BUFFER_VIEW_PROTOTYPE : OBJECT_PROTOTYPE,
            prototype || 0, type);
    };

    Records.prototype.objectPropertyHead = function (address) {
        return this.heap.readTrustedFieldU32(address, propertyHeadOffset(
            this.heap.recordType(address)), this.heap.recordType(address));
    };

    Records.prototype.setObjectPropertyHead = function (address, property) {
        var type = this.heap.recordType(address);
        if (type === Heap.Types.OBJECT) this.setObjectPropertyIndex(address, 0);
        this.heap.writeTrustedFieldU32(address, propertyHeadOffset(type), property || 0, type);
    };

    Records.prototype.bumpObjectStructureVersion = function (address) {
        if (this.heap.recordType(address) === Heap.Types.OBJECT) this.setObjectPropertyIndex(address, 0);
        this.heap.setFlags(address, (this.heap.flags(address) + 1) >>> 0);
    };

    Records.prototype.objectPropertyIndex = function (address) {
        return this.heap.readTrustedFieldU32(address, OBJECT_PROPERTY_INDEX, Heap.Types.OBJECT);
    };
    Records.prototype.setObjectPropertyIndex = function (address, index) {
        this.heap.writeTrustedFieldU32(address, OBJECT_PROPERTY_INDEX, index, Heap.Types.OBJECT);
    };
    Records.prototype.propertyIndexCount = function (address) {
        return this.heap.readTrustedFieldU32(address, PROPERTY_INDEX_COUNT, Heap.Types.PROPERTY_INDEX);
    };
    Records.prototype.propertyIndexStorage = function (address) {
        return this.heap.readTrustedFieldU32(address, PROPERTY_INDEX_HEAD, Heap.Types.PROPERTY_INDEX);
    };
    Records.prototype.propertyIndexCapacity = function (address) {
        return this.heap.readTrustedFieldU32(address, PROPERTY_INDEX_CAPACITY, Heap.Types.PROPERTY_INDEX);
    };
    Records.prototype.propertyIndexSlot = function (address, slot) {
        return this.heap.readTrustedFieldU32(address,
            PROPERTY_INDEX_SLOTS + slot * Heap.WORD_BYTES, Heap.Types.PROPERTY_INDEX);
    };

    /* Ordinary-object entries are one-based packed slots. Named entries on
     * special record kinds remain legacy record IDs behind this boundary.
     * Value-cell addresses are temporary, never persistent property handles. */
    Records.prototype.ownPropertyStorage = function (owner) {
        return this.objectPropertyHead(owner);
    };
    Records.prototype.ownPropertyEpoch = function (owner) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            return storage ? this.heap.flags(storage) : 0;
        }
        return this.heap.flags(owner);
    };
    Records.prototype.ownPropertyGeneration = function (owner) {
        return this.heap.mark(owner);
    };
    Records.prototype.ownPropertyEntryDescriptor = function (owner, entry) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            var offset = this.propertyStorageEntryOffset(storage, entry);
            if (!this.heap.readTrustedFieldU32(storage, offset + PROPERTY_ENTRY_KEY)) {
                throw new RangeError("deleted property storage entry");
            }
            return this.heap.trustedPayloadAddress(storage, offset + PROPERTY_ENTRY_KEY);
        }
        return this.heap.trustedPayloadAddress(entry, PROPERTY_KEY);
    };
    Records.prototype.propertyDescriptorAttributes = function (descriptor) {
        return this.heap.memory.readU32Trusted(descriptor + PROPERTY_DESCRIPTOR_ATTRIBUTES);
    };
    /* Internal semantic accesses have just found or guarded this live entry.
     * Like vectorCellWithinLength, this avoids repeating bounds/key checks.
     * No callback or structural mutation may intervene before using the view.
     * Keep ownPropertyEntryDescriptor as the checked low-level API. */
    Records.prototype.resolvedOwnPropertyEntryDescriptor = function (owner, entry) {
        this.heap.requireRecord(owner);
        if (!this.resolvedDescriptorKernel) {
            /* The kernel returns a process address on x86, an offset with
             * the JS backend's zero base. Expose one offset contract here. */
            this.resolvedDescriptorKernel = compilePropertyStorageKernel("ownPropertyEntryDescriptorKernel", this.heap.memory,
                {returnsHeapOffset: true});
        }
        return this.resolvedDescriptorKernel(this.heap.memory, 0, owner, entry);
    };
    Records.prototype.propertyDescriptorSetter = function (descriptor) {
        return this.heap.memory.readU32Trusted(descriptor + PROPERTY_DESCRIPTOR_SETTER);
    };
    Records.prototype.propertyDescriptorValueCell = function (descriptor) {
        return descriptor + PROPERTY_DESCRIPTOR_VALUE;
    };
    Records.prototype.ownPropertyEntryValueCell = function (owner, entry) {
        return this.propertyDescriptorValueCell(this.ownPropertyEntryDescriptor(owner, entry));
    };
    Records.prototype.resolvedOwnPropertyEntryValueCell = function (owner, entry) {
        return this.propertyDescriptorValueCell(
            this.resolvedOwnPropertyEntryDescriptor(owner, entry));
    };
    Records.prototype.ownPropertyEntryAttributes = function (owner, entry) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            return this.propertyStorageAttributes(this.ownPropertyStorage(owner), entry);
        }
        return this.propertyAttributes(entry);
    };
    Records.prototype.ownPropertyEntryKey = function (owner, entry) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            return this.propertyStorageKey(this.ownPropertyStorage(owner), entry);
        }
        return this.propertyKey(entry);
    };
    Records.prototype.setOwnPropertyEntryAttributes = function (owner, entry, attributes) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            this.heap.writeTrustedFieldU32(storage,
                this.propertyStorageEntryOffset(storage, entry) + PROPERTY_ENTRY_ATTRIBUTES,
                attributes);
            return;
        }
        this.setPropertyAttributes(entry, attributes);
    };
    Records.prototype.ownPropertyEntrySetter = function (owner, entry) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            return this.propertyStorageSetter(this.ownPropertyStorage(owner), entry);
        }
        return this.propertySetter(entry);
    };
    Records.prototype.setOwnPropertyEntrySetter = function (owner, entry, setter) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            if (setter) this.heap.requireRecord(setter);
            var storage = this.ownPropertyStorage(owner);
            this.heap.writeTrustedFieldU32(storage,
                this.propertyStorageEntryOffset(storage, entry) + PROPERTY_ENTRY_SETTER,
                setter || 0);
            return;
        }
        this.setPropertySetter(entry, setter);
    };

    Records.prototype.findOwnPropertyEntry = function (owner, key) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            if (!storage) return 0;
            if (typeof key === "number") return this.findPropertyStorageEntry(storage, key);
            var entry = this.lastOwnPropertyEntry(owner);
            while (entry) {
                if (this.readString(this.propertyStorageKey(storage, entry)) === key) return entry;
                entry = this.previousOwnPropertyEntry(owner, entry);
            }
            return 0;
        }
        return this.findOwnProperty(owner, key);
    };
    Records.prototype.defineOwnPropertyEntry = function (owner, key, attributes) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var entry = this.findOwnPropertyEntry(owner, key);
            if (entry) {
                this.setOwnPropertyEntryAttributes(owner, entry,
                    attributes === undefined ? DEFAULT_ATTRIBUTES : attributes);
                return entry;
            }
            var storage = this.ownPropertyStorage(owner);
            var previousStorage = storage;
            if (!storage) storage = this.allocatePropertyStorage(PROPERTY_STORAGE_INITIAL_CAPACITY);
            else if (this.propertyStorageLength(storage) === this.propertyStorageCapacity(storage)) {
                if (this.propertyStorageCapacity(storage) === 0) {
                    storage = this.growPropertyStorage(storage, PROPERTY_STORAGE_INITIAL_CAPACITY);
                } else if (this.propertyStorageLiveCount(storage) * 2 <= this.propertyStorageLength(storage)) {
                    storage = this.copyLivePropertyStorage(storage, this.propertyStorageCapacity(storage));
                } else storage = this.growPropertyStorage(storage, this.propertyStorageLength(storage) + 1);
            }
            this.setObjectPropertyHead(owner, storage);
            if (previousStorage && previousStorage !== storage) {
                this.discardPropertyStorageIndex(previousStorage);
                this.retirePropertyStorageRecord(previousStorage);
            }
            return this.appendPropertyStorageEntry(storage, key, attributes);
        }
        return this.defineOwnProperty(owner, key, attributes);
    };
    Records.prototype.deleteOwnPropertyEntry = function (owner, key) {
        var entry = this.findOwnPropertyEntry(owner, key);
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            if (entry) this.deletePropertyStorageEntry(this.ownPropertyStorage(owner), entry);
            return true;
        }
        var deleted = this.deleteOwnProperty(owner, key);
        if (entry && deleted) this.heap.freeRecord(entry);
        return deleted;
    };

    /* Walk backwards in insertion order. Legacy lists are newest first;
     * packed storage walks live slots backwards. Never expose list links
     * or assume that an entry is a separately allocated heap record. */
    Records.prototype.lastOwnPropertyEntry = function (owner) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            return storage ? this.previousOwnPropertyEntry(owner,
                this.propertyStorageLength(storage) + 1) : 0;
        }
        return this.objectPropertyHead(owner);
    };
    Records.prototype.previousOwnPropertyEntry = function (owner, entry) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            while (--entry > 0) {
                if (this.propertyStorageKey(storage, entry)) return entry;
            }
            return 0;
        }
        return this.propertyNext(entry);
    };
    Records.prototype.releaseOwnPropertyStorage = function (owner) {
        if (this.heap.recordType(owner) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(owner);
            this.setObjectPropertyHead(owner, 0);
            if (storage) {
                var hash = this.propertyStorageHashIndex(storage);
                if (hash) this.heap.freeRecord(hash);
                this.heap.freeRecord(storage);
            }
            return;
        }
        var entry = this.lastOwnPropertyEntry(owner);
        var index = this.heap.recordType(owner) === Heap.Types.OBJECT ?
            this.objectPropertyIndex(owner) : 0;
        this.setObjectPropertyHead(owner, 0);
        while (entry) {
            var previous = this.previousOwnPropertyEntry(owner, entry);
            this.heap.freeRecord(entry);
            entry = previous;
        }
        if (index) this.heap.freeRecord(index);
    };

    Records.prototype.findOwnProperty = function (object, keyString) {
        if (this.heap.recordType(object) === Heap.Types.OBJECT) {
            throw new Error("ordinary properties require owner/entry accessors");
        }
        if (typeof keyString === "number") {
            this.heap.requireRecord(keyString, Heap.Types.STRING);
            if (!this.linkedPropertyLookupKernel) {
                this.linkedPropertyLookupKernel = compilePropertyStorageKernel("findLinkedPropertyEntryKernel", this.heap.memory);
            }
            return this.linkedPropertyLookupKernel(this.heap.memory, 0, object, keyString);
        }
        var property = this.objectPropertyHead(object);
        while (property) {
            var candidate = this.heap.readTrustedFieldU32(
                property, PROPERTY_KEY, Heap.Types.PROPERTY);
            if (this.readString(candidate) === keyString) {
                return property;
            }
            property = this.heap.readTrustedFieldU32(property, PROPERTY_NEXT,
                                              Heap.Types.PROPERTY);
        }
        return 0;
    };

    Records.prototype.defineOwnProperty = function (object, keyAddress, attributes) {
        if (this.heap.recordType(object) === Heap.Types.OBJECT) {
            throw new Error("ordinary properties require owner/entry accessors");
        }
        this.heap.requireRecord(keyAddress, Heap.Types.STRING);
        var property = this.findOwnProperty(object, keyAddress);
        if (!property) {
            property = this.heap.allocateRecordWords(Heap.Types.PROPERTY,
                PROPERTY_BYTES, this.objectPropertyHead(object), keyAddress,
                attributes === undefined ? DEFAULT_ATTRIBUTES : attributes, 0);
            this.setObjectPropertyHead(object, property);
            if (this.heap.recordType(object) === Heap.Types.ARRAY &&
                    Records.isArrayIndex(this.readString(keyAddress))) {
                this.setArrayHasIndexedDescriptors(object, 1);
            }
            return property;
        }
        this.heap.writeTrustedFieldU32(property, PROPERTY_ATTRIBUTES,
            attributes === undefined ? DEFAULT_ATTRIBUTES : attributes,
            Heap.Types.PROPERTY);
        return property;
    };

    /* Shared immutable function-property tails. The successor, when present,
     * is another immutable tail. No writable/configurable bits are permitted;
     * dynamic arguments/caller values are resolved from the activation. */
    Records.prototype.allocateImmutableNullProperty = function (keyAddress, nextProperty) {
        this.heap.requireRecord(keyAddress, Heap.Types.STRING);
        var property = this.heap.allocateRecordWords(Heap.Types.PROPERTY,
            PROPERTY_BYTES, nextProperty || 0, keyAddress, 0, 0);
        this.cells.writePrimitiveAt(this.propertyValueCell(property), null);
        return property;
    };

    Records.prototype.propertyValueCell = function (property) {
        return this.heap.trustedPayloadAddress(property, PROPERTY_VALUE, CELL_BYTES,
                                        Heap.Types.PROPERTY);
    };

    Records.prototype.legacyPropertyDescriptorAddress = function (property) {
        return this.heap.trustedPayloadAddress(property, PROPERTY_KEY, 0, Heap.Types.PROPERTY);
    };

    Records.prototype.propertyAttributes = function (property) {
        return this.heap.readTrustedFieldU32(property, PROPERTY_ATTRIBUTES,
                                      Heap.Types.PROPERTY);
    };

    Records.prototype.setPropertyAttributes = function (property, attributes) {
        this.heap.writeTrustedFieldU32(property, PROPERTY_ATTRIBUTES,
            attributes, Heap.Types.PROPERTY);
    };

    Records.prototype.propertySetter = function (property) {
        return this.heap.readTrustedFieldU32(property, PROPERTY_SETTER,
                                             Heap.Types.PROPERTY);
    };

    Records.prototype.setPropertySetter = function (property, setter) {
        if (setter) this.heap.requireRecord(setter);
        this.heap.writeTrustedFieldU32(property, PROPERTY_SETTER, setter || 0,
                                       Heap.Types.PROPERTY);
    };

    Records.prototype.propertyKey = function (property) {
        return this.heap.readTrustedFieldU32(property, PROPERTY_KEY, Heap.Types.PROPERTY);
    };

    Records.prototype.propertyNext = function (property) {
        return this.heap.readTrustedFieldU32(property, PROPERTY_NEXT, Heap.Types.PROPERTY);
    };

    Records.prototype.countEnumerableOwnProperties = function (source) {
        var property = this.lastOwnPropertyEntry(source);
        var count = 0;
        while (property) {
            if (this.ownPropertyEntryAttributes(source, property) & ATTR_ENUMERABLE) count++;
            property = this.previousOwnPropertyEntry(source, property);
        }
        return count;
    };

    Records.prototype.countOwnProperties = function (source) {
        if (this.heap.recordType(source) === Heap.Types.OBJECT) {
            var storage = this.ownPropertyStorage(source);
            return storage ? this.propertyStorageLiveCount(storage) : 0;
        }
        var property = this.lastOwnPropertyEntry(source);
        var count = 0;
        while (property) {
            count++;
            property = this.previousOwnPropertyEntry(source, property);
        }
        return count;
    };

    Records.prototype.cloneEnumerableOwnProperties = function (
            source, target, knownPropertyCount) {
        return this.cloneOwnProperties(
            source, target, knownPropertyCount, true);
    };

    Records.prototype.cloneOwnProperties = function (
            source, target, knownPropertyCount, enumerableOnly) {
        if (this.objectPropertyHead(target)) {
            throw new Error("property clone target must be empty");
        }
        var sourceProperty = this.lastOwnPropertyEntry(source);
        var propertyCount = knownPropertyCount === undefined ?
            (enumerableOnly ? this.countEnumerableOwnProperties(source) :
                              this.countOwnProperties(source)) :
            knownPropertyCount;
        if (!propertyCount) return 0;
        if (this.heap.recordType(target) === Heap.Types.ARRAY) {
            this.setArrayHasIndexedDescriptors(target,
                this.heap.recordType(source) === Heap.Types.ARRAY ?
                this.arrayHasIndexedDescriptors(source) : 1);
        }
        if (this.heap.recordType(target) === Heap.Types.OBJECT) {
            var storage = this.allocatePropertyStorage(propertyCount);
            if (this.heap.recordType(source) === Heap.Types.OBJECT &&
                    this.heap.recordInitializer &&
                    this.heap.recordInitializer.clonePackedProperties) {
                var cloned = this.heap.recordInitializer.clonePackedProperties(
                    this.ownPropertyStorage(source), target, storage,
                    propertyCount, enumerableOnly);
                if (cloned !== storage) throw new Error("packed property clone count changed");
                return storage;
            }
            this.heap.writeTrustedFieldU32(storage, PROPERTY_STORAGE_LENGTH, propertyCount);
            this.heap.writeTrustedFieldU32(storage, PROPERTY_STORAGE_LIVE_COUNT, propertyCount);
            var entry = propertyCount;
            while (sourceProperty) {
                var sourceAttributes = this.ownPropertyEntryAttributes(source, sourceProperty);
                if (!enumerableOnly || (sourceAttributes & ATTR_ENUMERABLE)) {
                    var offset = this.propertyStorageEntryOffset(storage, entry);
                    this.heap.writeTrustedFieldU32(storage, offset + PROPERTY_ENTRY_KEY,
                        this.ownPropertyEntryKey(source, sourceProperty));
                    this.heap.writeTrustedFieldU32(storage, offset + PROPERTY_ENTRY_ATTRIBUTES, sourceAttributes);
                    this.heap.writeTrustedFieldU32(storage, offset + PROPERTY_ENTRY_SETTER,
                        this.ownPropertyEntrySetter(source, sourceProperty));
                    this.cells.copyAt(this.propertyStorageValueCell(storage, entry),
                        this.ownPropertyEntryValueCell(source, sourceProperty));
                    entry--;
                }
                sourceProperty = this.previousOwnPropertyEntry(source, sourceProperty);
            }
            this.setObjectPropertyHead(target, storage);
            return storage;
        }
        if (this.heap.recordInitializer &&
            this.heap.recordInitializer.cloneProperties &&
            this.heap.recordType(source) !== Heap.Types.OBJECT) {
            var recordBytes = Heap.HEADER_SIZE + PROPERTY_BYTES;
            var requestedBytes = propertyCount * recordBytes;
            var block = this.heap.allocateRecord(
                Heap.Types.PROPERTY, requestedBytes - Heap.HEADER_SIZE);
            var blockBytes = this.heap.recordSize(block);
            this.heap.allocationCount += propertyCount - 1;
            return this.heap.recordInitializer.cloneProperties(
                this.objectPropertyHead(source), target, block, blockBytes,
                propertyCount, enumerableOnly);
        }
        sourceProperty = this.lastOwnPropertyEntry(source);
        var firstClone = 0;
        var previousClone = 0;
        while (sourceProperty) {
            var attributes = this.ownPropertyEntryAttributes(source, sourceProperty);
            if (!enumerableOnly || (attributes & ATTR_ENUMERABLE)) {
                var clone = this.heap.allocateRecordWords(Heap.Types.PROPERTY,
                    PROPERTY_BYTES, 0, this.ownPropertyEntryKey(source, sourceProperty),
                    attributes, this.ownPropertyEntrySetter(source, sourceProperty));
                this.cells.copyAt(this.propertyValueCell(clone),
                                  this.ownPropertyEntryValueCell(source, sourceProperty));
                if (!firstClone) firstClone = clone;
                if (previousClone) {
                    this.heap.writeTrustedFieldU32(previousClone,
                        PROPERTY_NEXT, clone, Heap.Types.PROPERTY);
                }
                previousClone = clone;
            }
            sourceProperty = this.previousOwnPropertyEntry(source, sourceProperty);
        }
        this.setObjectPropertyHead(target, firstClone);
        return firstClone;
    };

    Records.prototype.deleteOwnProperty = function (object, keyAddress) {
        if (this.heap.recordType(object) === Heap.Types.OBJECT) {
            return this.deleteOwnPropertyEntry(object, keyAddress);
        }
        var previous = 0;
        var property = this.objectPropertyHead(object);
        while (property) {
            var next = this.propertyNext(property);
            if (this.propertyKey(property) === keyAddress) {
                if (previous) {
                    this.heap.writeTrustedFieldU32(previous, PROPERTY_NEXT, next,
                                            Heap.Types.PROPERTY);
                } else this.setObjectPropertyHead(object, next);
                this.bumpObjectStructureVersion(object);
                return true;
            }
            previous = property;
            property = next;
        }
        return true;
    };

    Records.prototype.allocateValueVector = function (capacity) {
        capacity = Number(capacity) || 0;
        if (capacity < 0 || capacity !== Math.floor(capacity)) {
            throw new RangeError("invalid value-vector capacity");
        }
        var address = this.heap.allocateRecordWords(Heap.Types.VALUE_VECTOR,
            VECTOR_CELLS + capacity * CELL_BYTES, 0, capacity, 0, 0);
        return address;
    };

    Records.prototype.constantPoolLength = function (pool) {
        return this.heap.readTrustedFieldU32(pool, CONSTANT_POOL_LENGTH, Heap.Types.CONSTANT_POOL);
    };
    Records.prototype.constantPoolExecutionCache = function (pool) {
        return this.heap.readTrustedFieldU32(pool, CONSTANT_POOL_EXECUTION_CACHE, Heap.Types.CONSTANT_POOL);
    };
    Records.prototype.constantPoolTag = function (pool, index) {
        return this.heap.memory.readU8(this.heap.trustedPayloadAddress(pool,
            CONSTANT_POOL_TAGS + index, 1, Heap.Types.CONSTANT_POOL));
    };
    Records.prototype.constantPoolDataAddress = function (pool) {
        var tagBytes = (this.constantPoolLength(pool) + Heap.RECORD_ALIGNMENT - 1) &
            ~(Heap.RECORD_ALIGNMENT - 1);
        return this.heap.trustedPayloadAddress(pool, CONSTANT_POOL_TAGS + tagBytes,
            0, Heap.Types.CONSTANT_POOL);
    };
    Records.prototype.constantPoolLow = function (pool, index) {
        return this.heap.memory.readU32(this.constantPoolDataAddress(pool) +
            index * CONSTANT_POOL_PAYLOAD_BYTES);
    };
    Records.prototype.constantPoolHigh = function (pool, index) {
        if (this.constantPoolTag(pool, index) !== ValueCells.Tags.DOUBLE) return 0;
        var ordinal = 0;
        for (var previous = 0; previous < index; previous++) {
            if (this.constantPoolTag(pool, previous) === ValueCells.Tags.DOUBLE) ordinal++;
        }
        return this.heap.memory.readU32(this.constantPoolDataAddress(pool) +
            this.constantPoolLength(pool) * CONSTANT_POOL_PAYLOAD_BYTES + ordinal * Heap.WORD_BYTES);
    };

    Records.prototype.narrowProgramConstants = function (vector) {
        /* A compact owner cannot be shrunk into an inline pool larger than
         * itself. Its backing remains the canonical storage. */
        if (this.heap.flags(vector) & VECTOR_BACKED_FLAG) return false;
        var length = this.vectorLength(vector);
        var tagBytes = (length + Heap.RECORD_ALIGNMENT - 1) & ~(Heap.RECORD_ALIGNMENT - 1);
        var tags = [], highs = [], base = this.vectorCellsAddress(vector), index;
        for (index = 0; index < length; index++) {
            var original = base + index * CELL_BYTES;
            var originalTag = this.cells.tagAt(original);
            tags[index] = originalTag;
            if (originalTag === ValueCells.Tags.DOUBLE) highs.push(this.cells.payloadHighAt(original));
        }
        var payloadBytes = CONSTANT_POOL_TAGS + tagBytes + length * CONSTANT_POOL_PAYLOAD_BYTES +
            highs.length * Heap.WORD_BYTES;
        var size = (Heap.HEADER_SIZE + payloadBytes + Heap.RECORD_ALIGNMENT - 1) &
            ~(Heap.RECORD_ALIGNMENT - 1);
        if (this.heap.recordSize(vector) - size < Heap.HEADER_SIZE + Heap.RECORD_ALIGNMENT) return false;
        /* Pack payloads forwards before shifting the packed run right. Tags
         * are retained until that overlap-safe move completes. No inner-heap
         * allocation or guest callback occurs during this transformation. */
        for (index = 0; index < length; index++) {
            var source = base + index * CELL_BYTES, tag = tags[index];
            var low = tag === ValueCells.Tags.INT32 || tag === ValueCells.Tags.REFERENCE ||
                tag === ValueCells.Tags.DOUBLE ? this.cells.payloadLowAt(source) : 0;
            this.heap.memory.writeU32(base + index * CONSTANT_POOL_PAYLOAD_BYTES, low);
        }
        this.heap.memory.copy(base + tagBytes, base, length * CONSTANT_POOL_PAYLOAD_BYTES);
        this.heap.memory.fill(base, tagBytes, 0);
        for (index = 0; index < length; index++) this.heap.memory.writeU8(base + index, tags[index]);
        var highBase = base + tagBytes + length * CONSTANT_POOL_PAYLOAD_BYTES;
        for (index = 0; index < highs.length; index++) {
            this.heap.memory.writeU32(highBase + index * Heap.WORD_BYTES, highs[index]);
        }
        this.heap.writeTrustedFieldU32(vector, CONSTANT_POOL_EXECUTION_CACHE, 0);
        this.heap.shrinkRecord(vector, payloadBytes, Heap.Types.CONSTANT_POOL);
        return true;
    };

    Records.prototype.executionProgramConstants = function (program) {
        var pool = this.programConstants(program);
        if (this.heap.recordType(pool) !== Heap.Types.CONSTANT_POOL) return pool;
        var cached = this.constantPoolExecutionCache(pool);
        if (cached) return cached;
        var length = this.constantPoolLength(pool), index = 0;
        cached = this.allocateValueVector(length);
        while (index < length) {
            this.cells.writeBitsAt(this.vectorCell(cached, index), this.constantPoolTag(pool, index),
                this.constantPoolLow(pool, index), this.constantPoolHigh(pool, index));
            index++;
        }
        this.setVectorLength(cached, length);
        this.heap.writeTrustedFieldU32(pool, CONSTANT_POOL_EXECUTION_CACHE, cached, Heap.Types.CONSTANT_POOL);
        return cached;
    };

    /* Private program maps contain signed register/slot indices, not values
     * or references. Their length/capacity header matches a value vector, but
     * each element is one int32 and the collector treats the record as a leaf. */
    Records.prototype.allocateIntegerVector = function (length) {
        if (length < 0 || length !== Math.floor(length)) {
            throw new RangeError("invalid integer-vector length");
        }
        return this.heap.allocateRecordWords(Heap.Types.INTEGER_VECTOR,
            INTEGER_VECTOR_VALUES + length * Heap.WORD_BYTES, length, length, 0, 0);
    };

    Records.prototype.integerVectorLength = function (vector) {
        return this.heap.readTrustedFieldU32(vector, VECTOR_LENGTH,
            Heap.Types.INTEGER_VECTOR);
    };

    Records.prototype.allocateIntegerVectorFromValues = function (values) {
        var length = values.length, index = 0;
        while (index < length) {
            var value = values[index++];
            if (value !== (value | 0)) throw new RangeError("invalid integer-vector value");
        }
        var vector = this.allocateIntegerVector(length);
        var destination = this.heap.trustedPayloadAddress(vector,
            INTEGER_VECTOR_VALUES, length * Heap.WORD_BYTES, Heap.Types.INTEGER_VECTOR);
        this.heap.memory.writeWords32LE(destination, values);
        return vector;
    };

    Records.prototype.integerVectorValue = function (vector, index) {
        if (index < 0 || index >= this.integerVectorLength(vector) ||
                index !== Math.floor(index)) throw new RangeError("invalid integer-vector index");
        return this.heap.readTrustedFieldU32(vector,
            INTEGER_VECTOR_VALUES + index * Heap.WORD_BYTES, Heap.Types.INTEGER_VECTOR) | 0;
    };

    Records.prototype.setIntegerVectorValue = function (vector, index, value) {
        if (index < 0 || index >= this.integerVectorLength(vector) ||
                index !== Math.floor(index) || value !== (value | 0)) {
            throw new RangeError("invalid integer-vector write");
        }
        this.heap.writeTrustedFieldU32(vector,
            INTEGER_VECTOR_VALUES + index * Heap.WORD_BYTES, value, Heap.Types.INTEGER_VECTOR);
    };

    Records.prototype.integerVectorExecutionCache = function (vector) {
        return this.heap.readTrustedFieldU32(vector, INTEGER_VECTOR_EXECUTION_CACHE,
            Heap.Types.INTEGER_VECTOR);
    };

    Records.prototype.vectorLength = function (vector) {
        return this.heap.readTrustedFieldU32(vector, VECTOR_LENGTH, Heap.Types.VALUE_VECTOR);
    };

    Records.prototype.setVectorLength = function (vector, length) {
        if (length < 0 || length > this.vectorCapacity(vector) ||
            length !== Math.floor(length)) throw new RangeError("invalid vector length");
        this.heap.writeTrustedFieldU32(vector, VECTOR_LENGTH, length,
                                Heap.Types.VALUE_VECTOR);
    };

    Records.prototype.vectorCapacity = function (vector) {
        return this.heap.readTrustedFieldU32(vector, VECTOR_CAPACITY,
                                      Heap.Types.VALUE_VECTOR);
    };

    /* Backing replacement preserves complete tagged cells, including holes.
     * Validate the logical ranges once, then use the memory layer's checked
     * disjoint bulk copy instead of revalidating every word of every cell. */
    Records.prototype.copyValueVectorCells = function (target, source, count) {
        if (count < 0 || count !== Math.floor(count) ||
                count > this.vectorLength(source) || count > this.vectorCapacity(target)) {
            throw new RangeError("value-vector copy is out of bounds");
        }
        this.heap.memory.copyDisjointRange(this.vectorCellsAddress(target),
            this.vectorCellsAddress(source), count * CELL_BYTES);
    };

    Records.prototype.vectorCell = function (vector, index) {
        var capacity = this.vectorCapacity(vector);
        if (index < 0 || index >= capacity || index !== Math.floor(index)) {
            throw new RangeError("value-vector index is out of bounds");
        }
        if (this.heap.flags(vector) & VECTOR_BACKED_FLAG) {
            return this.vectorCellsAddress(vector) + index * CELL_BYTES;
        }
        return this.heap.trustedPayloadAddress(vector, VECTOR_CELLS + index * CELL_BYTES,
                                        CELL_BYTES, Heap.Types.VALUE_VECTOR);
    };

    Records.prototype.vectorCellWithinLength = function (vector, index) {
        if (this.heap.flags(vector) & VECTOR_BACKED_FLAG) {
            return this.vectorCellsAddress(vector) + index * CELL_BYTES;
        }
        return this.heap.trustedPayloadAddress(vector,
            VECTOR_CELLS + index * CELL_BYTES);
    };

    Records.prototype.allocateArray = function (prototype, capacity) {
        var elements = this.allocateValueVector(capacity || 0);
        return this.heap.allocateRecordWords(Heap.Types.ARRAY, ARRAY_BYTES,
                                              prototype || 0, 0, elements, 0);
    };

    Records.prototype.arrayElements = function (array) {
        return this.heap.readTrustedFieldU32(array, ARRAY_ELEMENTS, Heap.Types.ARRAY);
    };

    Records.prototype.arrayReserved = function (array) {
        return this.heap.readTrustedFieldU32(array, ARRAY_RESERVED,
                                             Heap.Types.ARRAY);
    };

    Records.prototype.setArrayReserved = function (array, value) {
        this.heap.writeTrustedFieldU32(array, ARRAY_RESERVED, value >>> 0,
                                       Heap.Types.ARRAY);
    };

    Records.prototype.arrayLength = function (array) {
        return this.heap.readTrustedFieldU32(array, ARRAY_LENGTH, Heap.Types.ARRAY);
    };

    /* A monotonic shape summary: zero proves no named numeric descriptors.
     * Deletion may leave a conservative positive; it never creates a false
     * negative. Dense elements are deliberately not part of this summary. */
    Records.prototype.arrayHasIndexedDescriptors = function (array) {
        return this.heap.readTrustedFieldU32(array, ARRAY_INDEXED_DESCRIPTORS, Heap.Types.ARRAY);
    };
    Records.prototype.setArrayHasIndexedDescriptors = function (array, value) {
        this.heap.writeTrustedFieldU32(array, ARRAY_INDEXED_DESCRIPTORS, value ? 1 : 0, Heap.Types.ARRAY);
    };

    Records.prototype.arrayElementCell = function (array, index) {
        return this.vectorCell(this.arrayElements(array), index);
    };

    Records.prototype.setArrayElements = function (array, vector) {
        this.heap.requireRecord(vector, Heap.Types.VALUE_VECTOR);
        this.heap.writeTrustedFieldU32(array, ARRAY_ELEMENTS, vector, Heap.Types.ARRAY);
    };

    Records.prototype.setArrayLength = function (array, length) {
        if (length < 0 || length > 4294967295 || length !== Math.floor(length)) {
            throw new RangeError("invalid array length");
        }
        this.heap.writeTrustedFieldU32(array, ARRAY_LENGTH, length, Heap.Types.ARRAY);
        var elements = this.arrayElements(array);
        this.setVectorLength(elements, Math.min(length, this.vectorCapacity(elements)));
    };

    Records.prototype.allocateEnvironment = function (parent, slotCount, program) {
        if (parent) this.heap.requireRecord(parent, Heap.Types.ENVIRONMENT);
        if (program) this.heap.requireRecord(program, Heap.Types.PROGRAM);
        slotCount = Number(slotCount);
        if (slotCount < 0 || slotCount !== Math.floor(slotCount)) {
            throw new RangeError("invalid environment slot count");
        }
        var address = this.heap.allocateRecordWords(Heap.Types.ENVIRONMENT,
            ENVIRONMENT_CELLS + slotCount * CELL_BYTES,
            parent || 0, slotCount, program || 0, 0);
        var index = 0;
        while (index < slotCount) {
            this.cells.writePrimitiveAt(this.environmentCell(address, index), undefined);
            index++;
        }
        return address;
    };

    Records.prototype.environmentProgram = function (environment) {
        return this.heap.readTrustedFieldU32(
            environment, ENVIRONMENT_PROGRAM, Heap.Types.ENVIRONMENT);
    };

    Records.prototype.environmentScopeData = function (environment) {
        return this.heap.readTrustedFieldU32(
            environment, ENVIRONMENT_RESERVED, Heap.Types.ENVIRONMENT);
    };

    Records.prototype.environmentObject = function (environment) {
        if (this.heap.flags(environment) & Records.EnvironmentFlags.SINGLE_BINDING) return 0;
        return this.environmentScopeData(environment);
    };

    Records.prototype.environmentArgumentMap = function (environment) {
        return this.heap.readTrustedFieldU32(
            environment, ENVIRONMENT_ARGUMENT_MAP, Heap.Types.ENVIRONMENT);
    };

    Records.prototype.setEnvironmentArgumentMap = function (environment, map) {
        if (map) this.heap.requireRecord(map, Heap.Types.INTEGER_VECTOR);
        this.heap.writeTrustedFieldU32(environment, ENVIRONMENT_ARGUMENT_MAP,
            map || 0, Heap.Types.ENVIRONMENT);
    };

    Records.prototype.environmentBindingName = function (environment) {
        return this.heap.flags(environment) & Records.EnvironmentFlags.SINGLE_BINDING ?
            this.environmentScopeData(environment) : 0;
    };

    Records.prototype.setEnvironmentScopeData = function (environment, reference) {
        if (reference) this.heap.requireRecord(reference);
        this.heap.writeTrustedFieldU32(
            environment, ENVIRONMENT_RESERVED, reference || 0,
            Heap.Types.ENVIRONMENT);
    };

    Records.prototype.setEnvironmentObject = function (environment, object) {
        this.setEnvironmentScopeData(environment, object);
    };

    Records.prototype.allocateObjectEnvironment = function (parent, object) {
        var environment = this.allocateEnvironment(parent, 0, 0);
        this.setEnvironmentObject(environment, object);
        return environment;
    };

    Records.prototype.environmentParent = function (environment) {
        return this.heap.readTrustedFieldU32(environment, ENVIRONMENT_PARENT,
                                      Heap.Types.ENVIRONMENT);
    };

    Records.prototype.environmentSlotCount = function (environment) {
        return this.heap.readTrustedFieldU32(environment, ENVIRONMENT_COUNT,
                                      Heap.Types.ENVIRONMENT);
    };

    Records.prototype.environmentCell = function (environment, slot) {
        var count = this.environmentSlotCount(environment);
        if (slot < 0 || slot >= count || slot !== Math.floor(slot)) {
            throw new RangeError("environment slot is out of bounds");
        }
        return this.heap.trustedPayloadAddress(environment,
            ENVIRONMENT_CELLS + slot * CELL_BYTES, CELL_BYTES,
            Heap.Types.ENVIRONMENT);
    };

    Records.prototype.allocateFunction = function (nativeFunction, prototype,
                                                     closure, metadata,
                                                     homeContext) {
        var type = nativeFunction ? Heap.Types.NATIVE_FUNCTION :
                                    Heap.Types.BYTECODE_FUNCTION;
        var address = this.heap.allocateRecordWords(type, FUNCTION_BYTES,
            prototype || 0, 0, closure || 0, metadata || 0);
        this.heap.writeTrustedFieldU32(address, FUNCTION_HOME_CONTEXT,
            homeContext || 0, type);
        return address;
    };

    Records.prototype.allocateRegExp = function (pattern, flags, prototype) {
        var patternAddress = this.allocateString(pattern);
        var flagsAddress = this.allocateString(flags);
        return this.heap.allocateRecordWords(Heap.Types.REGEXP, REGEXP_BYTES,
            patternAddress, flagsAddress, prototype || 0, 0);
    };

    Records.prototype.regexpPattern = function (regexp) {
        return this.readString(this.heap.readTrustedFieldU32(
            regexp, REGEXP_PATTERN, Heap.Types.REGEXP));
    };

    Records.prototype.regexpFlags = function (regexp) {
        return this.readString(this.heap.readTrustedFieldU32(
            regexp, REGEXP_FLAGS, Heap.Types.REGEXP));
    };

    Records.prototype.replaceRegExpContents = function (target, replacement) {
        return compilePropertyStorageKernel("replaceRegExpContentsKernel", this.heap.memory)(
            this.heap.memory, 0, target, replacement);
    };

    Records.prototype.allocateBufferBacking = function (length) {
        length = Number(length);
        var host = this.heap.memory.host;
        var external = host.isMMVM && length >= Heap.BufferBackingPolicy.LARGE_BYTES;
        if (external) {
            var provider = this.heap.recordAllocationProvider;
            if (provider && provider.prepareExternalBufferAllocation) {
                provider.prepareExternalBufferAllocation(length);
            } else if (length > this.heap.maximumAllocationLimit - this.externalBackingBytes) {
                throw new RangeError("external buffer budget exhausted");
            }
        }
        var address = this.heap.allocateRecordWords(Heap.Types.BUFFER_BACKING,
            BUFFER_BACKING_DATA + (external ? 0 : length), 0, length, 0, 0);
        if (external) {
            var externalPointer = host.ffi.call(host.callocPointer, [length, 1]);
            if (!externalPointer) {
                this.heap.freeRecord(address, "failed external backing allocation");
                throw new RangeError("native buffer allocation failed");
            }
            this.heap.setFlags(address, Heap.BufferBackingPolicy.EXTERNAL);
            this.setBufferBackingPointer(address, externalPointer);
            this.adjustExternalBackingBytes(length);
            return address;
        }
        var pointer = this.heap.memory.nativeAddress(
            address + Heap.HEADER_SIZE + BUFFER_BACKING_DATA);
        this.heap.writeTrustedFieldU32(address, BUFFER_BACKING_POINTER,
                                       pointer, Heap.Types.BUFFER_BACKING);
        return address;
    };

    Records.prototype.allocateBufferView = function (backing, offset, length,
                                                       prototype, kind) {
        var address = this.heap.allocateRecordWords(Heap.Types.BUFFER_VIEW,
            BUFFER_VIEW_BYTES, backing, offset, length, prototype || 0);
        this.heap.writeTrustedFieldU32(address, BUFFER_VIEW_KIND, kind || 0,
                                       Heap.Types.BUFFER_VIEW);
        return address;
    };

    Records.prototype.bufferViewBacking = function (view) {
        return this.heap.readTrustedFieldU32(view, BUFFER_VIEW_BACKING,
                                      Heap.Types.BUFFER_VIEW);
    };

    Records.prototype.bufferViewOffset = function (view) {
        return this.heap.readTrustedFieldU32(view, BUFFER_VIEW_OFFSET,
                                      Heap.Types.BUFFER_VIEW);
    };

    Records.prototype.bufferViewLength = function (view) {
        return this.heap.readTrustedFieldU32(view, BUFFER_VIEW_LENGTH,
                                      Heap.Types.BUFFER_VIEW);
    };

    Records.prototype.bufferViewKind = function (view) {
        return this.heap.readTrustedFieldU32(view, BUFFER_VIEW_KIND,
                                      Heap.Types.BUFFER_VIEW);
    };

    Records.prototype.bufferBackingMetadata = function (backing) {
        return this.heap.readTrustedFieldU32(backing, BUFFER_BACKING_METADATA,
                                      Heap.Types.BUFFER_BACKING);
    };

    Records.prototype.setBufferBackingMetadata = function (backing, metadata) {
        if (metadata) this.heap.requireRecord(metadata, Heap.Types.BUFFER_VIEW);
        this.heap.writeTrustedFieldU32(backing, BUFFER_BACKING_METADATA,
            metadata || 0, Heap.Types.BUFFER_BACKING);
    };

    Records.prototype.bufferBackingPointer = function (backing) {
        var pointer = this.heap.readTrustedFieldU32(
            backing, BUFFER_BACKING_POINTER, Heap.Types.BUFFER_BACKING);
        return pointer >= 2147483648 ? pointer - 4294967296 : pointer;
    };

    Records.prototype.setBufferBackingPointer = function (backing, pointer) {
        this.heap.writeTrustedFieldU32(backing, BUFFER_BACKING_POINTER,
            pointer, Heap.Types.BUFFER_BACKING);
    };

    Records.prototype.bufferBackingIsExternal = function (backing) {
        if (this.heap.memory.allocation && !this.heap.memory.allocation.isNative) return false;
        return (this.heap.flags(backing) & Heap.BufferBackingPolicy.EXTERNAL) !== 0;
    };

    Records.prototype.releaseExternalBufferBacking = function (backing) {
        if (!this.bufferBackingIsExternal(backing)) return;
        this.adjustExternalBackingBytes(-this.bufferBackingLength(backing));
        var pointer = this.bufferBackingPointer(backing);
        this.setBufferBackingPointer(backing, 0);
        this.heap.setFlags(backing, this.heap.flags(backing) & ~Heap.BufferBackingPolicy.EXTERNAL);
        var host = this.heap.memory.host;
        host.ffi.call(host.freePointer, [pointer]);
    };

    Records.prototype.adjustExternalBackingBytes = function (change) {
        var provider = this.heap.recordAllocationProvider;
        if (provider && provider.stateAddress) {
            var state = provider.stateAddress;
            this.setEngineExternalBufferBytes(state,
                this.engineExternalBufferBytes(state) + change);
        } else this.externalBackingBytes += change;
    };

    Records.prototype.bufferBackingsForSnapshot = function () {
        var records = this;
        var saved = [];
        this.heap.visitRecords(function (address, type) {
            if (type !== Heap.Types.BUFFER_BACKING) return;
            saved.push({address: address,
                        pointer: records.bufferBackingPointer(address),
                        flags: records.heap.flags(address),
                        length: records.bufferBackingLength(address)});
        });
        return saved;
    };

    Records.prototype.suspendBufferPointersForSnapshot = function (saved) {
        saved = saved || this.bufferBackingsForSnapshot();
        for (var index = 0; index < saved.length; index++) {
            this.setBufferBackingPointer(saved[index].address, 0);
        }
        return saved;
    };

    Records.prototype.restoreBufferPointersAfterSnapshot = function (saved) {
        var index = 0;
        while (index < saved.length) {
            this.setBufferBackingPointer(saved[index].address, saved[index].pointer);
            this.heap.setFlags(saved[index].address, saved[index].flags);
            index++;
        }
    };

    /* Payloads occupy an explicitly planned, aligned byte area, not a shadow
     * reservation in the live heap. Canonical files place it before the heap;
     * context snapshots place it after the copied record regions. */
    Records.prototype.layoutExternalBufferSnapshot = function (saved, start) {
        var cursor = start;
        for (var index = 0; index < saved.length; index++) {
            var backing = saved[index];
            if (!(backing.flags & Heap.BufferBackingPolicy.EXTERNAL)) continue;
            cursor = Heap.alignRecordBytes(cursor);
            backing.snapshotOffset = cursor;
            cursor += backing.length;
            if (cursor > Heap.SizePolicy.MAXIMUM_MIB * Heap.SizePolicy.MIB) {
                throw new RangeError("snapshot buffer payloads exceed 1 GiB");
            }
        }
        return cursor;
    };

    Records.prototype.writeSnapshotBufferPointers = function (snapshot, saved) {
        var host = this.heap.memory.host;
        for (var index = 0; index < saved.length; index++) {
            var backing = saved[index];
            host.write32LE(snapshot, backing.address + Heap.HEADER_SIZE + BUFFER_BACKING_POINTER,
                backing.flags & Heap.BufferBackingPolicy.EXTERNAL ? backing.snapshotOffset : 0);
        }
    };

    Records.prototype.copyExternalBufferDataToSnapshot = function (snapshot, saved) {
        var host = this.heap.memory.host;
        if (!snapshot.isNative) return;
        var index = 0;
        while (index < saved.length) {
            var backing = saved[index++];
            if (!(backing.flags & Heap.BufferBackingPolicy.EXTERNAL)) continue;
            if (backing.snapshotOffset === undefined || backing.snapshotOffset < 0 ||
                    backing.snapshotOffset + backing.length > snapshot.length) {
                throw new RangeError("external buffer snapshot payload is outside its allocation");
            }
            host.ffi.call(host.memcpyPointer, [snapshot.pointer + backing.snapshotOffset,
                backing.pointer, backing.length]);
        }
    };

    Records.prototype.externalBufferBackings = function (addresses) {
        var result = [], records = this;
        if (!this.heap.memory.allocation.isNative) return result;
        function visit(address, type) {
            if (type === Heap.Types.BUFFER_BACKING && records.bufferBackingIsExternal(address)) {
                result.push({address: address, pointer: records.bufferBackingPointer(address),
                    flags: records.heap.flags(address), length: records.bufferBackingLength(address)});
            }
        }
        if (addresses) {
            for (var index = 0; index < addresses.length; index++) {
                visit(addresses[index], this.heap.recordType(addresses[index]));
            }
        } else this.heap.visitRecords(visit);
        return result;
    };

    Records.prototype.restoreExternalBufferSnapshotContents = function (saved, snapshot) {
        var host = this.heap.memory.host;
        for (var index = 0; index < saved.length; index++) {
            var backing = saved[index];
            host.ffi.call(host.memcpyPointer, [backing.pointer,
                snapshot.pointer + backing.snapshotOffset, backing.length]);
        }
    };

    /* The standalone bootstrap uses this named description to rebuild native
     * Buffer data pointers after mapping the relocatable heap template.  Keep
     * record-layout knowledge in HeapRecords rather than duplicating offsets
     * in the machine-code emitter. */
    Records.prototype.standaloneBufferRebindLayout = function () {
        return {
            firstRecord: 64,
            recordType: 0,
            recordSize: 4,
            bufferBackingType: Heap.Types.BUFFER_BACKING,
            bufferPointer: Heap.HEADER_SIZE + BUFFER_BACKING_POINTER,
            bufferData: Heap.HEADER_SIZE + BUFFER_BACKING_DATA
        };
    };

    Records.prototype.bufferBackingLength = function (backing) {
        return this.heap.readTrustedFieldU32(backing, BUFFER_BACKING_LENGTH,
                                      Heap.Types.BUFFER_BACKING);
    };

    Records.prototype.bufferBackingDataAddress = function (backing) {
        this.heap.requireRecord(backing, Heap.Types.BUFFER_BACKING);
        return backing + Heap.HEADER_SIZE + BUFFER_BACKING_DATA;
    };

    Records.prototype.readBufferByte = function (backing, offset) {
        var length = this.bufferBackingLength(backing);
        if (offset < 0 || offset >= length) {
            throw new RangeError("Buffer index out of range");
        }
        var inlineAddress = this.bufferBackingDataAddress(backing);
        if (this.heap.memory.allocation && this.heap.memory.allocation.isNative) {
            return this.heap.memory.host.ffi.peek8(this.bufferBackingPointer(backing) + offset);
        }
        return this.heap.memory.readU8Trusted(inlineAddress + offset);
    };

    Records.prototype.writeBufferByte = function (backing, offset, value) {
        var length = this.bufferBackingLength(backing);
        if (offset < 0 || offset >= length) {
            throw new RangeError("Buffer index out of range");
        }
        var inlineAddress = this.bufferBackingDataAddress(backing);
        if (this.heap.memory.allocation && this.heap.memory.allocation.isNative) {
            this.heap.memory.host.ffi.poke8(this.bufferBackingPointer(backing) + offset, value);
            return;
        }
        this.heap.memory.writeU8Trusted(inlineAddress + offset, value);
    };

    Records.prototype.readBufferU32LE = function (backing, offset) {
        if (offset < 0 || offset + 4 > this.bufferBackingLength(backing)) {
            throw new RangeError("Buffer read out of range");
        }
        var inlineAddress = this.bufferBackingDataAddress(backing);
        if (this.heap.memory.allocation && this.heap.memory.allocation.isNative) {
            return this.heap.memory.host.ffi.peek32(this.bufferBackingPointer(backing) + offset) >>> 0;
        }
        return this.heap.memory.readU32Trusted(inlineAddress + offset);
    };

    Records.prototype.writeBufferU32LE = function (backing, offset, value) {
        if (offset < 0 || offset + 4 > this.bufferBackingLength(backing)) {
            throw new RangeError("Buffer write out of range");
        }
        var inlineAddress = this.bufferBackingDataAddress(backing);
        if (this.heap.memory.allocation && this.heap.memory.allocation.isNative) {
            this.heap.memory.host.ffi.poke32(this.bufferBackingPointer(backing) + offset, value);
            return;
        }
        this.heap.memory.writeU32Trusted(inlineAddress + offset, value);
    };

    Records.prototype.functionClosure = function (address) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.NATIVE_FUNCTION &&
            type !== Heap.Types.BYTECODE_FUNCTION) {
            throw new TypeError("record is not a function");
        }
        return this.heap.readTrustedFieldU32(address, FUNCTION_CLOSURE, type);
    };

    Records.prototype.functionMetadata = function (address) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.NATIVE_FUNCTION &&
            type !== Heap.Types.BYTECODE_FUNCTION) {
            throw new TypeError("record is not a function");
        }
        return this.heap.readTrustedFieldU32(address, FUNCTION_METADATA, type);
    };

    Records.prototype.setFunctionClosure = function (address, closure) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.NATIVE_FUNCTION && type !== Heap.Types.BYTECODE_FUNCTION) {
            throw new TypeError("record is not a function");
        }
        if (closure) this.heap.requireRecord(closure);
        this.heap.writeTrustedFieldU32(address, FUNCTION_CLOSURE, closure, type);
    };

    Records.prototype.functionHomeContext = function (address) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.NATIVE_FUNCTION &&
            type !== Heap.Types.BYTECODE_FUNCTION) {
            throw new TypeError("record is not a function");
        }
        return this.heap.readTrustedFieldU32(
            address, FUNCTION_HOME_CONTEXT, type);
    };

    Records.prototype.functionGCNext = function (address) {
        return this.heap.readTrustedFieldU32(
            address, FUNCTION_GC_NEXT, Heap.Types.NATIVE_FUNCTION);
    };

    Records.prototype.setFunctionHomeContext = function (address, context) {
        var type = this.heap.recordType(address);
        if (type !== Heap.Types.NATIVE_FUNCTION && type !== Heap.Types.BYTECODE_FUNCTION) {
            throw new TypeError("record is not a function");
        }
        if (context) this.heap.requireRecord(context, Heap.Types.CONTEXT);
        this.heap.writeTrustedFieldU32(address, FUNCTION_HOME_CONTEXT, context, type);
    };

    Records.prototype.setFunctionGCNext = function (address, next) {
        this.heap.writeTrustedFieldU32(
            address, FUNCTION_GC_NEXT, next || 0,
            Heap.Types.NATIVE_FUNCTION);
    };

    Records.prototype.allocateFrame = function (program, environment, caller,
                                                  returnSlot, registerCount,
                                                  context, callable, incomingCount) {
        incomingCount = incomingCount || 0;
        var address = this.heap.allocateRecordWords(Heap.Types.FRAME,
            FRAME_REGISTERS + (registerCount + incomingCount) * CELL_BYTES,
            program || 0, environment || 0, caller || 0, 0);
        this.heap.writeTrustedFieldU32(address, FRAME_RETURN_SLOT, returnSlot >>> 0,
                                Heap.Types.FRAME);
        this.heap.writeTrustedFieldU32(address, FRAME_REGISTER_COUNT, registerCount,
                                Heap.Types.FRAME);
        this.heap.writeTrustedFieldU32(address, FRAME_CONTEXT, context || 0,
                                Heap.Types.FRAME);
        this.heap.writeTrustedFieldU32(address, FRAME_CALLABLE, callable || 0,
                                Heap.Types.FRAME);
        this.heap.writeTrustedFieldU32(address, FRAME_INCOMING_COUNT, incomingCount,
                                Heap.Types.FRAME);
        var index = 0;
        while (index < registerCount) {
            this.cells.writePrimitiveAt(this.frameRegisterCell(address, index), undefined);
            index++;
        }
        index = 0;
        while (index < incomingCount) {
            this.cells.writePrimitiveAt(this.frameIncomingArgumentCell(address, index++), undefined);
        }
        if (this.frameHandler(address) !== 0) {
            throw new Error("fresh guest frame has a nonempty handler chain: " +
                            this.frameHandler(address));
        }
        return address;
    };

    Records.prototype.framePC = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_PC, Heap.Types.FRAME);
    };

    Records.prototype.frameProgram = function (frame) {
        return this.heap.readTrustedFieldU32(
            frame, FRAME_PROGRAM, Heap.Types.FRAME);
    };

    Records.prototype.frameCaller = function (frame) {
        return this.heap.readTrustedFieldU32(
            frame, FRAME_CALLER, Heap.Types.FRAME);
    };

    Records.prototype.frameReturnSlot = function (frame) {
        var value = this.heap.readTrustedFieldU32(
            frame, FRAME_RETURN_SLOT, Heap.Types.FRAME);
        return value >= 2147483648 ? value - 4294967296 : value;
    };

    Records.prototype.setFrameReturnMode = function (frame, mode) {
        this.heap.setFlags(frame, mode);
    };

    Records.prototype.setFramePC = function (frame, pc) {
        this.heap.writeTrustedFieldU32(frame, FRAME_PC, pc, Heap.Types.FRAME);
    };

    Records.prototype.frameRegisterCount = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_REGISTER_COUNT, Heap.Types.FRAME);
    };

    Records.prototype.frameCallable = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_CALLABLE, Heap.Types.FRAME);
    };

    Records.prototype.frameIncomingCount = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_INCOMING_COUNT, Heap.Types.FRAME);
    };

    Records.prototype.frameIncomingDescriptors = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_INCOMING_DESCRIPTORS, Heap.Types.FRAME);
    };

    Records.prototype.frameIncomingOffset = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_INCOMING_OFFSET, Heap.Types.FRAME);
    };

    Records.prototype.frameIncomingArgumentCell = function (frame, index) {
        if (index < 0 || index >= this.frameIncomingCount(frame) || index !== Math.floor(index)) {
            throw new RangeError("incoming argument is out of bounds");
        }
        var descriptors = this.frameIncomingDescriptors(frame);
        if (descriptors) {
            var register = this.integerVectorValue(descriptors,
                index + this.frameIncomingOffset(frame));
            return this.frameRegisterCell(this.frameCaller(frame), register);
        }
        return this.heap.trustedPayloadAddress(frame, FRAME_REGISTERS +
            (this.frameRegisterCount(frame) + index) * CELL_BYTES, CELL_BYTES, Heap.Types.FRAME);
    };

    Records.prototype.frameEnvironment = function (frame) {
        return this.heap.readTrustedFieldU32(
            frame, FRAME_ENVIRONMENT, Heap.Types.FRAME);
    };

    Records.prototype.setFrameEnvironment = function (frame, environment) {
        if (environment) {
            this.heap.requireRecord(environment, Heap.Types.ENVIRONMENT);
        }
        this.heap.writeTrustedFieldU32(
            frame, FRAME_ENVIRONMENT, environment || 0, Heap.Types.FRAME);
    };

    Records.prototype.frameContext = function (frame) {
        return this.heap.readTrustedFieldU32(
            frame, FRAME_CONTEXT, Heap.Types.FRAME);
    };

    Records.prototype.frameRegisterCell = function (frame, register) {
        var count = this.frameRegisterCount(frame);
        if (register < 0 || register >= count || register !== Math.floor(register)) {
            throw new RangeError("frame register is out of bounds");
        }
        return this.heap.trustedPayloadAddress(frame,
            FRAME_REGISTERS + register * CELL_BYTES, CELL_BYTES, Heap.Types.FRAME);
    };

    Records.prototype.frameRegisterDisplacement = function (register) {
        if (register < 0 || register !== Math.floor(register)) {
            throw new RangeError("invalid frame register");
        }
        return Heap.HEADER_SIZE + FRAME_REGISTERS + register * CELL_BYTES;
    };

    /* Physical tail storage, including unused cached-frame capacity. Unlike
     * frameRegisterCell this is for snapshot normalization, not execution. */
    Records.prototype.frameStorageCapacity = function (frame) {
        return (this.heap.recordSize(frame) - Heap.HEADER_SIZE - FRAME_REGISTERS) / CELL_BYTES;
    };
    Records.prototype.frameStorageCell = function (frame, index) {
        if (index < 0 || index >= this.frameStorageCapacity(frame) || index !== Math.floor(index)) {
            throw new RangeError("frame storage slot is out of bounds");
        }
        return this.heap.trustedPayloadAddress(frame,
            FRAME_REGISTERS + index * CELL_BYTES, CELL_BYTES, Heap.Types.FRAME);
    };

    Records.prototype.framePCAddress = function (frame) {
        return this.heap.trustedPayloadAddress(
            frame, FRAME_PC, 4, Heap.Types.FRAME);
    };

    Records.prototype.frameRegistersAddress = function (frame) {
        return this.heap.trustedPayloadAddress(
            frame, FRAME_REGISTERS, 0, Heap.Types.FRAME);
    };

    Records.prototype.frameHandler = function (frame) {
        return this.heap.readTrustedFieldU32(frame, FRAME_HANDLER);
    };

    Records.prototype.setFrameHandler = function (frame, handler) {
        this.heap.writeTrustedFieldU32(frame, FRAME_HANDLER, handler || 0);
    };

    Records.prototype.pushFrameHandler = function (frame, target, bindingSlot, flags) {
        var handler = this.heap.allocateRecordWords(Heap.Types.HANDLER,
            HANDLER_BYTES, this.frameHandler(frame), target, bindingSlot,
            this.frameEnvironment(frame));
        this.heap.setFlags(handler, flags || 0);
        this.setFrameHandler(frame, handler);
        return handler;
    };

    Records.prototype.popFrameHandler = function (frame) {
        var handler = this.frameHandler(frame);
        if (!handler) return 0;
        this.setFrameHandler(frame,
            this.heap.readTrustedFieldU32(handler, HANDLER_NEXT));
        return handler;
    };

    Records.prototype.handlerTarget = function (handler) {
        return this.heap.readTrustedFieldU32(handler, HANDLER_TARGET);
    };

    Records.prototype.handlerBindingSlot = function (handler) {
        return this.heap.readTrustedFieldU32(handler, HANDLER_BINDING_SLOT);
    };

    Records.prototype.handlerEnvironment = function (handler) {
        return this.heap.readTrustedFieldU32(
            handler, HANDLER_RESERVED, Heap.Types.HANDLER);
    };

    Records.prototype.allocateBytecode = function (code, compact) {
        var wideCount = 0, wide8Count = 0, index;
        if (compact) {
            for (index = 0; index < code.length; index++) {
                if (code[index] !== -1 && (code[index] < 0 ||
                        code[index] >= BYTECODE_PACKED_MINUS_ONE)) wideCount++;
                if (code[index] !== -1 && (code[index] < 0 ||
                        code[index] >= BYTECODE_PACKED8_MINUS_ONE)) wide8Count++;
            }
            var packedBytes = (code.length * BYTECODE_PACKED_UNIT_BYTES +
                Heap.RECORD_ALIGNMENT - 1) & ~(Heap.RECORD_ALIGNMENT - 1);
            var tableBytes = wideCount * BYTECODE_WIDE_ENTRY_WORDS * Heap.WORD_BYTES;
            var packed8Bytes = (code.length + Heap.RECORD_ALIGNMENT - 1) & ~(Heap.RECORD_ALIGNMENT - 1);
            var table8Bytes = wide8Count * BYTECODE_WIDE_ENTRY_WORDS * Heap.WORD_BYTES;
            var unitBytes = BYTECODE_PACKED_UNIT_BYTES;
            var minusOne = BYTECODE_PACKED_MINUS_ONE, wideMarker = BYTECODE_PACKED_WIDE;
            if (packed8Bytes + table8Bytes < packedBytes + tableBytes) {
                packedBytes = packed8Bytes; tableBytes = table8Bytes; wideCount = wide8Count;
                unitBytes = 1; minusOne = BYTECODE_PACKED8_MINUS_ONE; wideMarker = BYTECODE_PACKED8_WIDE;
            }
            if (packedBytes + tableBytes < code.length * Heap.WORD_BYTES) {
                var packed = this.heap.allocateRecordWords(Heap.Types.BYTECODE,
                    BYTECODE_WORDS + packedBytes + tableBytes, code.length, 0, 0, 0);
                this.heap.setFlags(packed, BYTECODE_COMPACT_FLAG |
                    (unitBytes === 1 ? BYTECODE_COMPACT8_FLAG : 0) |
                    (wideCount << BYTECODE_WIDE_COUNT_SHIFT));
                var base = this.bytecodeWordsAddress(packed);
                var wideOffset = BYTECODE_WORDS + packedBytes;
                var pendingUnit = 0, unitsPerWord = Heap.WORD_BYTES / unitBytes;
                for (index = 0; index < code.length; index++) {
                    var value = code[index], unit = value;
                    if (value === -1) unit = minusOne;
                    else if (value < 0 || value >= minusOne) {
                        unit = wideMarker;
                        this.heap.writeTrustedFieldU32(packed, wideOffset, index);
                        this.heap.writeTrustedFieldU32(packed, wideOffset + Heap.WORD_BYTES, value);
                        wideOffset += BYTECODE_WIDE_ENTRY_WORDS * Heap.WORD_BYTES;
                    }
                    pendingUnit |= unit << ((index & (unitsPerWord - 1)) * unitBytes * 8);
                    if (((index + 1) & (unitsPerWord - 1)) === 0) {
                        this.heap.memory.writeU32(base + (index + 1 - unitsPerWord) * unitBytes, pendingUnit);
                        pendingUnit = 0;
                    }
                }
                if (code.length & (unitsPerWord - 1)) this.heap.memory.writeU32(base +
                    (code.length & ~(unitsPerWord - 1)) * unitBytes, pendingUnit);
                return packed;
            }
        }
        var address = this.heap.allocateRecordWords(Heap.Types.BYTECODE,
            BYTECODE_WORDS + code.length * 4, code.length, 0, 0, 0);
        this.heap.memory.writeWords32LE(this.bytecodeWordsAddress(address), code);
        return address;
    };

    Records.prototype.bytecodeLength = function (bytecode) {
        return this.heap.readTrustedFieldU32(bytecode, BYTECODE_LENGTH,
                                      Heap.Types.BYTECODE);
    };

    Records.prototype.bytecodeExecutionCache = function (bytecode) {
        return this.heap.readTrustedFieldU32(bytecode,
            BYTECODE_EXECUTION_CACHE, Heap.Types.BYTECODE);
    };

    Records.prototype.setBytecodeExecutionCache = function (bytecode, decoded) {
        this.heap.writeTrustedFieldU32(bytecode,
            BYTECODE_EXECUTION_CACHE, decoded, Heap.Types.BYTECODE);
    };

    Records.prototype.bytecodeWord = function (bytecode, index) {
        if (index < 0 || index >= this.bytecodeLength(bytecode) ||
            index !== Math.floor(index)) throw new RangeError("invalid bytecode index");
        if ((this.heap.flags(bytecode) & BYTECODE_STORAGE_FLAG_MASK) === BYTECODE_BACKED_FLAG) {
            return this.heap.memory.readU32Trusted(this.bytecodeWordsAddress(bytecode) + index * Heap.WORD_BYTES) | 0;
        }
        if (this.heap.flags(bytecode) & BYTECODE_COMPACT_FLAG) {
            var flags = this.heap.flags(bytecode);
            var small = !!(flags & BYTECODE_COMPACT8_FLAG);
            var unitBytes = small ? 1 : BYTECODE_PACKED_UNIT_BYTES;
            var unit = small ? this.heap.memory.readU8(this.bytecodeWordsAddress(bytecode) + index) :
                this.heap.memory.readU16(this.bytecodeWordsAddress(bytecode) + index * unitBytes);
            if (unit === (small ? BYTECODE_PACKED8_MINUS_ONE : BYTECODE_PACKED_MINUS_ONE)) return -1;
            if (unit !== (small ? BYTECODE_PACKED8_WIDE : BYTECODE_PACKED_WIDE)) return unit;
            var table = BYTECODE_WORDS + ((this.bytecodeLength(bytecode) *
                unitBytes + Heap.RECORD_ALIGNMENT - 1) &
                ~(Heap.RECORD_ALIGNMENT - 1));
            var pairBytes = BYTECODE_WIDE_ENTRY_WORDS * Heap.WORD_BYTES;
            var low = 0, high = flags >>> BYTECODE_WIDE_COUNT_SHIFT;
            if (this.legacyBytecodeFlags) high =
                (this.heap.recordSize(bytecode) - Heap.HEADER_SIZE - table) / pairBytes;
            while (low < high) {
                var middle = (low + high) >>> 1;
                var offset = table + middle * pairBytes;
                var found = this.heap.readTrustedFieldU32(bytecode, offset);
                if (found < index) low = middle + 1;
                else if (found > index) high = middle;
                else return this.heap.readTrustedFieldU32(bytecode, offset + Heap.WORD_BYTES) | 0;
            }
            throw new Error("compact bytecode wide operand is missing");
        }
        var word = this.heap.readTrustedFieldU32(bytecode,
            BYTECODE_WORDS + index * 4, Heap.Types.BYTECODE);
        return word >= 2147483648 ? word - 4294967296 : word;
    };

    Records.prototype.setBytecodeWord = function (bytecode, index, value) {
        if (this.heap.flags(bytecode) & BYTECODE_COMPACT_FLAG) {
            throw new TypeError("compact bytecode requires an owner-aware writable view");
        }
        if (index < 0 || index >= this.bytecodeLength(bytecode) ||
            index !== Math.floor(index)) throw new RangeError("invalid bytecode index");
        if ((this.heap.flags(bytecode) & BYTECODE_STORAGE_FLAG_MASK) === BYTECODE_BACKED_FLAG) {
            this.heap.memory.writeU32Trusted(this.bytecodeWordsAddress(bytecode) + index * Heap.WORD_BYTES, value);
            this.setBytecodeExecutionCache(bytecode, 0);
            return;
        }
        this.heap.writeTrustedFieldU32(bytecode,
            BYTECODE_WORDS + index * 4, value >>> 0, Heap.Types.BYTECODE);
        this.setBytecodeExecutionCache(bytecode, 0);
    };

    Records.prototype.bytecodeWordsAddress = function (bytecode) {
        if ((this.heap.flags(bytecode) & BYTECODE_STORAGE_FLAG_MASK) === BYTECODE_BACKED_FLAG) {
            return this.bufferBackingDataOffset(this.bytecodeBacking(bytecode)) + Heap.HEADER_SIZE + BYTECODE_WORDS;
        }
        return this.heap.trustedPayloadAddress(
            bytecode, BYTECODE_WORDS, 0, Heap.Types.BYTECODE);
    };

    Records.prototype.vectorCellsAddress = function (vector) {
        if (this.heap.flags(vector) & VECTOR_BACKED_FLAG) {
            return this.bufferBackingDataOffset(this.vectorBacking(vector)) + Heap.HEADER_SIZE + VECTOR_CELLS;
        }
        return this.heap.trustedPayloadAddress(
            vector, VECTOR_CELLS, 0, Heap.Types.VALUE_VECTOR);
    };
    Records.prototype.bytecodeBacking = function (bytecode) {
        return this.heap.readTrustedFieldU32(bytecode, BYTECODE_BACKING, Heap.Types.BYTECODE);
    };
    Records.prototype.vectorBacking = function (vector) {
        return this.heap.readTrustedFieldU32(vector, VECTOR_BACKING, Heap.Types.VALUE_VECTOR);
    };
    Records.prototype.bufferBackingDataOffset = function (backing) {
        var pointer = this.bufferBackingPointer(backing);
        return pointer ? (pointer - this.heap.memory.nativeAddress(0)) | 0 :
            backing + Heap.HEADER_SIZE + BUFFER_BACKING_DATA;
    };

    /* Ordered packed property storage. Entry IDs are one-based slots (zero
     * means not found), never addresses. Growth preserves IDs; compaction
     * requires the owning object's cache epoch to be invalidated. */
    Records.prototype.allocatePropertyStorage = function (capacity) {
        var maximum = Math.floor((this.heap.maximumAllocationLimit -
            Heap.HEADER_SIZE - PROPERTY_STORAGE_ENTRIES) / PROPERTY_ENTRY_BYTES);
        if (capacity < 0 || capacity > maximum || capacity !== Math.floor(capacity)) {
            throw new RangeError("invalid property storage capacity");
        }
        return this.heap.allocateRecordWords(Heap.Types.PROPERTY_STORAGE,
            PROPERTY_STORAGE_ENTRIES + capacity * PROPERTY_ENTRY_BYTES,
            0, capacity, 0, 0);
    };

    Records.prototype.propertyStorageLength = function (storage) {
        return this.heap.readTrustedFieldU32(storage, PROPERTY_STORAGE_LENGTH);
    };
    Records.prototype.propertyStorageCapacity = function (storage) {
        return this.heap.readTrustedFieldU32(storage, PROPERTY_STORAGE_CAPACITY);
    };
    Records.prototype.propertyStorageLiveCount = function (storage) {
        return this.heap.readTrustedFieldU32(storage, PROPERTY_STORAGE_LIVE_COUNT);
    };
    Records.prototype.propertyStorageHashIndex = function (storage) {
        return this.heap.readTrustedFieldU32(storage, PROPERTY_STORAGE_HASH);
    };
    Records.prototype.propertyStorageEntriesAddress = function (storage) {
        return this.heap.trustedPayloadAddress(storage, PROPERTY_STORAGE_ENTRIES);
    };
    Records.prototype.propertyStorageEntryOffset = function (storage, entry) {
        this.heap.requireRecord(storage, Heap.Types.PROPERTY_STORAGE);
        if (entry < 1 || entry !== Math.floor(entry) ||
                entry > this.propertyStorageLength(storage)) {
            throw new RangeError("invalid property storage entry");
        }
        return PROPERTY_STORAGE_ENTRIES + (entry - 1) * PROPERTY_ENTRY_BYTES;
    };
    Records.prototype.propertyStorageKey = function (storage, entry) {
        return this.heap.readTrustedFieldU32(storage,
            this.propertyStorageEntryOffset(storage, entry) + PROPERTY_ENTRY_KEY);
    };
    /* For a synchronous scan whose complete entry span was checked once.
     * No allocation, callback or structural mutation may invalidate that span. */
    Records.prototype.propertyStorageKeyWithinLength = function (storage, entry) {
        return this.heap.readTrustedFieldU32(storage,
            PROPERTY_STORAGE_ENTRIES + (entry - 1) * PROPERTY_ENTRY_BYTES + PROPERTY_ENTRY_KEY);
    };
    Records.prototype.propertyStorageAttributes = function (storage, entry) {
        return this.heap.readTrustedFieldU32(storage,
            this.propertyStorageEntryOffset(storage, entry) + PROPERTY_ENTRY_ATTRIBUTES);
    };
    Records.prototype.propertyStorageSetter = function (storage, entry) {
        return this.heap.readTrustedFieldU32(storage,
            this.propertyStorageEntryOffset(storage, entry) + PROPERTY_ENTRY_SETTER);
    };
    Records.prototype.propertyStorageValueCell = function (storage, entry) {
        var offset = this.propertyStorageEntryOffset(storage, entry);
        if (!this.propertyStorageKey(storage, entry)) {
            throw new RangeError("deleted property storage entry");
        }
        return this.heap.trustedPayloadAddress(storage, offset + PROPERTY_ENTRY_VALUE);
    };

    Records.prototype.propertyStorageAllocatedValueCell = function (storage, slot) {
        if (slot < 1 || slot > this.propertyStorageCapacity(storage) || slot !== Math.floor(slot)) {
            throw new RangeError("property storage slot is out of bounds");
        }
        return this.heap.trustedPayloadAddress(storage, PROPERTY_STORAGE_ENTRIES +
            (slot - 1) * PROPERTY_ENTRY_BYTES + PROPERTY_ENTRY_VALUE, CELL_BYTES,
            Heap.Types.PROPERTY_STORAGE);
    };
    Records.prototype.findPropertyStorageEntry = function (storage, key) {
        this.heap.requireRecord(key, Heap.Types.STRING);
        var index = this.preparePropertyStorageIndex(storage);
        var length = this.propertyStorageLength(storage);
        this.heap.checkPayload(storage, PROPERTY_STORAGE_ENTRIES,
            length * PROPERTY_ENTRY_BYTES, Heap.Types.PROPERTY_STORAGE);
        if (!this.propertyLookupKernel) {
            this.propertyLookupKernel = compilePropertyStorageKernel("findPropertyStorageEntryKernel", this.heap.memory);
        }
        var hash = this.stringHash(key);
        var found = this.propertyLookupKernel(this.heap.memory, 0, storage, key, index, hash);
        if (found !== Records.KernelConstants.PROPERTY_INDEX_UNAVAILABLE) return found;
        this.discardPropertyStorageIndex(storage);
        return this.propertyLookupKernel(this.heap.memory, 0, storage, key, 0, hash);
    };
    Records.prototype.insertPropertyStorageIndex = function (storage, index, entry) {
        var capacity = this.propertyIndexCapacity(index);
        var bucket = this.stringHash(this.propertyStorageKey(storage, entry)) & (capacity - 1);
        var probes = 0;
        while (probes++ < capacity) {
            if (!this.propertyIndexSlot(index, bucket)) {
                this.heap.writeTrustedFieldU32(index,
                    PROPERTY_INDEX_SLOTS + bucket * Heap.WORD_BYTES, entry);
                return true;
            }
            bucket = (bucket + 1) & (capacity - 1);
        }
        return false;
    };
    Records.prototype.preparePrototypePropertyIndex = function (owner) {
        if (this.heap.recordType(owner) !== Heap.Types.OBJECT) return 0;
        var storage = this.ownPropertyStorage(owner);
        return storage ? this.preparePropertyStorageIndex(storage,
            PROPERTY_INDEX_MINIMUM_PROTOTYPE_PROPERTIES) : 0;
    };
    Records.prototype.preparePropertyStorageIndex = function (storage, minimumProperties) {
        if (minimumProperties === undefined) minimumProperties = PROPERTY_INDEX_MINIMUM_PROPERTIES;
        var index = this.propertyStorageHashIndex(storage);
        var epoch = this.heap.flags(storage);
        if (index) {
            if (this.heap.readTrustedFieldU32(index, PROPERTY_INDEX_VERSION) === epoch) return index;
            this.discardPropertyStorageIndex(storage);
        }
        var count = this.propertyStorageLiveCount(storage);
        if (count < minimumProperties) return 0;
        var capacity = minimumProperties * 2;
        while (capacity < count * 2) capacity *= 2;
        var bytes = Heap.HEADER_SIZE + PROPERTY_INDEX_SLOTS + capacity * Heap.WORD_BYTES;
        if (this.heap.bump + bytes > this.heap.allocationLimit) return 0;
        index = this.heap.allocateRecordWords(Heap.Types.PROPERTY_INDEX,
            PROPERTY_INDEX_SLOTS + capacity * Heap.WORD_BYTES, storage, epoch, count, capacity);
        var length = this.propertyStorageLength(storage);
        for (var entry = 1; entry <= length; entry++) {
            if (this.propertyStorageKey(storage, entry)) {
                if (!this.insertPropertyStorageIndex(storage, index, entry)) return 0;
            }
        }
        this.heap.writeTrustedFieldU32(storage, PROPERTY_STORAGE_HASH, index);
        return index;
    };
    Records.prototype.definePropertyStorageEntry = function (storage, key, attributes, setter) {
        var entry = this.findPropertyStorageEntry(storage, key);
        if (entry) return entry;
        return this.appendPropertyStorageEntry(storage, key, attributes, setter);
    };
    Records.prototype.discardPropertyStorageIndex = function (storage) {
        var index = this.propertyStorageHashIndex(storage);
        if (index) {
            this.heap.writeTrustedFieldU32(storage, PROPERTY_STORAGE_HASH, 0);
            this.retirePropertyStorageRecord(index);
        }
    };
    Records.prototype.retirePropertyStorageRecord = function (record) {
        if (this.heap.flags(record) & PROPERTY_RECORD_SNAPSHOT_PIN) return;
        this.heap.memory.fill(this.heap.trustedPayloadAddress(record, 0),
            this.heap.recordSize(record) - Heap.HEADER_SIZE, 0);
        this.heap.freeRecord(record);
    };
    Records.prototype.nextPropertyStorageEpoch = function (storage) {
        var flags = this.heap.flags(storage);
        return ((flags & PROPERTY_RECORD_SNAPSHOT_PIN) |
            ((flags + 1) & PROPERTY_STORAGE_EPOCH_MASK)) >>> 0;
    };
    Records.prototype.appendPropertyStorageEntry = function (storage, key, attributes, setter) {
        this.heap.requireRecord(key, Heap.Types.STRING);
        var entry = this.propertyStorageLength(storage) + 1;
        if (entry > this.propertyStorageCapacity(storage)) {
            throw new RangeError("property storage needs growth before insertion");
        }
        if (setter) this.heap.requireRecord(setter);
        var epoch = this.heap.flags(storage);
        if (!this.propertyAppendKernel) {
            this.propertyAppendKernel = compilePropertyStorageKernel("appendPropertyStorageEntryKernel", this.heap.memory);
        }
        entry = this.propertyAppendKernel(this.heap.memory, 0, storage, key,
            attributes === undefined ? DEFAULT_ATTRIBUTES : attributes, setter || 0);
        var index = this.propertyStorageHashIndex(storage);
        if (index) {
            var live = this.propertyStorageLiveCount(storage);
            if (this.heap.readTrustedFieldU32(index, PROPERTY_INDEX_VERSION) === epoch &&
                    live * 2 <= this.propertyIndexCapacity(index) &&
                    this.insertPropertyStorageIndex(storage, index, entry)) {
                this.heap.writeTrustedFieldU32(index, PROPERTY_INDEX_COUNT, live);
                this.heap.writeTrustedFieldU32(index, PROPERTY_INDEX_VERSION, this.heap.flags(storage));
            } else this.discardPropertyStorageIndex(storage);
        }
        return entry;
    };
    Records.prototype.deletePropertyStorageEntry = function (storage, entry) {
        this.propertyStorageEntryOffset(storage, entry);
        if (!this.propertyStorageKey(storage, entry)) return false;
        if (!this.propertyClearKernel) {
            this.propertyClearKernel = compilePropertyStorageKernel("clearPropertyStorageEntryKernel", this.heap.memory);
        }
        if (this.propertyClearKernel(this.heap.memory, 0, storage, entry) === 0) {
            this.discardPropertyStorageIndex(storage);
        }
        return true;
    };
    Records.prototype.growPropertyStorage = function (storage, required) {
        var maximum = Math.floor((this.heap.maximumAllocationLimit -
            Heap.HEADER_SIZE - PROPERTY_STORAGE_ENTRIES) / PROPERTY_ENTRY_BYTES);
        if (required < 0 || required > maximum || required !== Math.floor(required)) {
            throw new RangeError("invalid required property storage capacity");
        }
        var capacity = this.propertyStorageCapacity(storage);
        if (required <= capacity) return storage;
        capacity = Math.max(1, capacity);
        while (capacity < required) capacity = Math.min(maximum,
            capacity + Math.max(1, capacity >>> 1));
        var grown = this.allocatePropertyStorage(capacity);
        var length = this.propertyStorageLength(storage);
        this.heap.memory.copyDisjointRange(this.propertyStorageEntriesAddress(grown),
            this.propertyStorageEntriesAddress(storage), length * PROPERTY_ENTRY_BYTES);
        this.heap.writeTrustedFieldU32(grown, PROPERTY_STORAGE_LENGTH, length);
        this.heap.writeTrustedFieldU32(grown, PROPERTY_STORAGE_LIVE_COUNT,
            this.propertyStorageLiveCount(storage));
        this.heap.setFlags(grown, this.nextPropertyStorageEpoch(storage) & PROPERTY_STORAGE_EPOCH_MASK);
        return grown;
    };
    Records.prototype.compactPropertyStorage = function (storage) {
        return this.copyLivePropertyStorage(storage, this.propertyStorageLiveCount(storage));
    };
    Records.prototype.copyLivePropertyStorage = function (storage, capacity) {
        var count = this.propertyStorageLiveCount(storage);
        var compacted = this.allocatePropertyStorage(capacity);
        var entry = 1, target = 0, length = this.propertyStorageLength(storage);
        while (entry <= length) {
            var offset = this.propertyStorageEntryOffset(storage, entry);
            if (this.propertyStorageKey(storage, entry)) {
                this.heap.memory.copyDisjointRange(this.heap.trustedPayloadAddress(compacted,
                    PROPERTY_STORAGE_ENTRIES + target * PROPERTY_ENTRY_BYTES),
                    this.heap.trustedPayloadAddress(storage, offset), PROPERTY_ENTRY_BYTES);
                target++;
            }
            entry++;
        }
        this.heap.writeTrustedFieldU32(compacted, PROPERTY_STORAGE_LENGTH, count);
        this.heap.writeTrustedFieldU32(compacted, PROPERTY_STORAGE_LIVE_COUNT, count);
        this.heap.setFlags(compacted, this.nextPropertyStorageEpoch(storage) & PROPERTY_STORAGE_EPOCH_MASK);
        return compacted;
    };

    Records.prototype.updatePropertyStorageDescriptor = function (storage, entry, attributes, setter) {
        var offset = this.propertyStorageEntryOffset(storage, entry);
        if (!this.propertyStorageKey(storage, entry)) throw new RangeError("deleted property entry");
        if (setter) this.heap.requireRecord(setter);
        this.heap.writeTrustedFieldU32(storage, offset + PROPERTY_ENTRY_ATTRIBUTES, attributes);
        this.heap.writeTrustedFieldU32(storage, offset + PROPERTY_ENTRY_SETTER, setter || 0);
        this.heap.setFlags(storage, this.nextPropertyStorageEpoch(storage));
    };

    Records.prototype.propertyStorageKeys = function (storage, enumerableOnly) {
        var length = this.propertyStorageLength(storage), count = 0, entry;
        for (entry = 1; entry <= length; entry++) {
            if (this.propertyStorageKey(storage, entry) && (!enumerableOnly ||
                    (this.propertyStorageAttributes(storage, entry) & ATTR_ENUMERABLE))) count++;
        }
        var keys = this.allocateValueVector(count), target = 0;
        for (entry = 1; entry <= length; entry++) {
            var key = this.propertyStorageKey(storage, entry);
            if (key && (!enumerableOnly ||
                    (this.propertyStorageAttributes(storage, entry) & ATTR_ENUMERABLE))) {
                this.cells.writeReferenceAt(this.vectorCell(keys, target++), key);
            }
        }
        this.setVectorLength(keys, count);
        return keys;
    };

    Records.prototype.allocateProgram = function (bytecode, constants, layout) {
        /* Materialize the typed payload before reserving the record. This
         * performs any JS reads/conversions before construction is incomplete;
         * the fresh dense integer vector can then use checked bulk ingress.
         * Order follows the canonical PROGRAM_* payload layout above. */
        var words = [bytecode | 0, constants | 0,
            layout.constantRegisters | 0, layout.bindingRegisters | 0,
            layout.parameterSlots | 0, layout.registerCount | 0,
            layout.argumentsSlot | 0, layout.thisSlot | 0,
            layout.selfBindingName | 0, layout.metadata | 0,
            layout.flags | 0, layout.bindingCount | 0,
            layout.source | 0, layout.bindingNames | 0,
            layout.debugReference | 0, 0, 0, 0];
        var address = this.heap.allocateRecordWords(Heap.Types.PROGRAM,
            PROGRAM_BYTES, 0, 0, 0, 0);
        this.heap.memory.writeWords32LE(
            this.heap.trustedPayloadAddress(address, PROGRAM_BYTECODE), words);
        return address;
    };

    Records.prototype.programBytecode = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_BYTECODE, Heap.Types.PROGRAM);
    };

    Records.prototype.programConstants = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_CONSTANTS, Heap.Types.PROGRAM);
    };

    Records.prototype.programConstantRegisters = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_CONSTANT_REGISTERS, Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramConstantRegisters = function (program, vector) {
        this.setProgramActivationLayout(program, 0);
        this.heap.writeTrustedFieldU32(program, PROGRAM_CONSTANT_REGISTERS,
            vector, Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramBindingRegisters = function (program, vector) {
        this.heap.writeTrustedFieldU32(program, PROGRAM_BINDING_REGISTERS,
            vector, Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramParameterSlots = function (program, vector) {
        this.heap.writeTrustedFieldU32(program, PROGRAM_PARAMETER_SLOTS,
            vector, Heap.Types.PROGRAM);
    };

    Records.prototype.programBindingRegisters = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_BINDING_REGISTERS, Heap.Types.PROGRAM);
    };

    Records.prototype.programBindingCount = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_BINDING_COUNT, Heap.Types.PROGRAM);
    };

    Records.prototype.programBindingNames = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_BINDING_NAMES,
            Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramBindingNames = function (program, names) {
        this.heap.writeTrustedFieldU32(program, PROGRAM_BINDING_NAMES, names,
            Heap.Types.PROGRAM);
        this.setProgramBindingIndex(program, 0);
        this.setProgramActivationLayout(program, 0);
    };

    Records.prototype.programBindingIndex = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_BINDING_INDEX, Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramBindingIndex = function (program, index) {
        this.heap.writeTrustedFieldU32(program, PROGRAM_BINDING_INDEX, index, Heap.Types.PROGRAM);
    };

    Records.prototype.verifyProgramBindingNames = function (program) {
        var names = this.programBindingNames(program);
        var expected = this.programBindingCount(program);
        if (!names) {
            if (expected && !this.programBindingRegisters(program)) {
                throw new Error("program " + program + " is missing its binding-name table");
            }
            return;
        }
        if (this.vectorLength(names) !== expected) {
            throw new Error("program " + program + " binding-name length " +
                this.vectorLength(names) + " does not match binding count " + expected);
        }
        for (var index = 0; index < expected; index++) {
            var cell = this.vectorCellWithinLength(names, index);
            if (this.cells.tagAt(cell) !== ValueCells.Tags.REFERENCE) {
                throw new Error("program " + program + " has a non-string binding name at " + index);
            }
            this.heap.requireRecord(this.cells.referenceAddressAt(cell), Heap.Types.STRING);
        }
        var table = this.programBindingIndex(program);
        if (table) {
            this.heap.requireRecord(table, Heap.Types.INTEGER_VECTOR);
            var capacity = this.integerVectorLength(table);
            if (!capacity || capacity < expected * 2 || (capacity & (capacity - 1))) {
                throw new Error("program " + program + " has an invalid binding-index capacity");
            }
            var seen = {};
            for (var bucket = 0; bucket < capacity; bucket++) {
                var entry = this.integerVectorValue(table, bucket);
                if (entry < 0 || entry > expected || (entry && seen["$" + entry])) {
                    throw new Error("program " + program + " has an invalid binding-index slot at " + bucket);
                }
                if (entry) seen["$" + entry] = true;
            }
        }
    };

    Records.prototype.programDebugReference = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_DEBUG_REFERENCE);
    };

    Records.prototype.programActivationLayout = function (program) {
        return this.heap.readTrustedFieldU32(program, PROGRAM_ACTIVATION_LAYOUT, Heap.Types.PROGRAM);
    };

    Records.prototype.setProgramActivationLayout = function (program, vector) {
        this.heap.writeTrustedFieldU32(program, PROGRAM_ACTIVATION_LAYOUT, vector, Heap.Types.PROGRAM);
    };

    Records.prototype.activationRegisters = function (layout) {
        return this.cells.referenceAddressAt(this.vectorCell(layout, Records.ActivationLayout.REGISTERS));
    };

    Records.prototype.activationParameterOffsets = function (layout) {
        return this.cells.referenceAddressAt(this.vectorCell(layout, Records.ActivationLayout.PARAMETER_OFFSETS));
    };

    Records.prototype.activationThisOffset = function (layout) {
        return this.cells.readPrimitiveAt(this.vectorCell(layout, Records.ActivationLayout.THIS_OFFSET));
    };

    Records.prototype.activationArgumentsOffset = function (layout) {
        return this.cells.readPrimitiveAt(this.vectorCell(layout, Records.ActivationLayout.ARGUMENTS_OFFSET));
    };

    Records.prototype.programSource = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_SOURCE, Heap.Types.PROGRAM);
    };

    Records.prototype.programFlags = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_FLAGS, Heap.Types.PROGRAM);
    };

    Records.prototype.programParameterSlots = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_PARAMETER_SLOTS, Heap.Types.PROGRAM);
    };

    Records.prototype.programRegisterCount = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_REGISTER_COUNT, Heap.Types.PROGRAM);
    };

    Records.prototype.programArgumentsSlot = function (program) {
        var value = this.heap.readTrustedFieldU32(
            program, PROGRAM_ARGUMENTS_SLOT, Heap.Types.PROGRAM);
        return value >= 2147483648 ? value - 4294967296 : value;
    };

    Records.prototype.programThisSlot = function (program) {
        var value = this.heap.readTrustedFieldU32(
            program, PROGRAM_THIS_SLOT, Heap.Types.PROGRAM);
        return value >= 2147483648 ? value - 4294967296 : value;
    };

    Records.prototype.programSelfBindingName = function (program) {
        return this.heap.readTrustedFieldU32(
            program, PROGRAM_SELF_BINDING_NAME, Heap.Types.PROGRAM);
    };

    Records.prototype.allocateContext = function (globalObject) {
        return this.heap.allocateRecordWords(Heap.Types.CONTEXT, CONTEXT_BYTES,
                                              globalObject, 0, 0, 0);
    };

    Records.prototype.allocateRootSlot = function (reference, next) {
        var slot = this.heap.allocateRecord(
            Heap.Types.ROOT_SLOT, ROOT_SLOT_BYTES);
        this.cells.writeReferenceAt(
            this.heap.trustedPayloadAddress(
                slot, ROOT_SLOT_VALUE, CELL_BYTES, Heap.Types.ROOT_SLOT),
            reference);
        this.heap.writeTrustedFieldU32(
            slot, ROOT_SLOT_NEXT, next || 0, Heap.Types.ROOT_SLOT);
        return slot;
    };

    Records.prototype.rootSlotNext = function (slot) {
        return this.heap.readTrustedFieldU32(
            slot, ROOT_SLOT_NEXT, Heap.Types.ROOT_SLOT);
    };

    Records.prototype.setRootSlotNext = function (slot, next) {
        this.heap.writeTrustedFieldU32(
            slot, ROOT_SLOT_NEXT, next || 0, Heap.Types.ROOT_SLOT);
    };

    Records.prototype.contextGlobal = function (context) {
        return this.heap.readTrustedFieldU32(context, CONTEXT_GLOBAL, Heap.Types.CONTEXT);
    };

    Records.prototype.setContextGlobal = function (context, globalObject) {
        this.heap.writeTrustedFieldU32(context, CONTEXT_GLOBAL, globalObject,
                                       Heap.Types.CONTEXT);
    };

    Records.prototype.setContextActiveFrame = function (context, frame) {
        this.heap.writeTrustedFieldU32(context, CONTEXT_ACTIVE_FRAME, frame || 0,
                                Heap.Types.CONTEXT);
    };

    Records.prototype.contextActiveFrame = function (context) {
        return this.heap.readTrustedFieldU32(
            context, CONTEXT_ACTIVE_FRAME, Heap.Types.CONTEXT);
    };

    Records.prototype.contextFlags = function (context) {
        return this.heap.readTrustedFieldU32(context, CONTEXT_FLAGS, Heap.Types.CONTEXT);
    };

    Records.prototype.markImplementationContext = function (context) {
        this.heap.writeTrustedFieldU32(context, CONTEXT_FLAGS,
            this.contextFlags(context) | Records.ContextFlags.IMPLEMENTATION, Heap.Types.CONTEXT);
    };

    Records.prototype.contextNext = function (context) {
        return this.heap.readTrustedFieldU32(
            context, CONTEXT_NEXT, Heap.Types.CONTEXT);
    };

    Records.prototype.setContextNext = function (context, next) {
        this.heap.writeTrustedFieldU32(
            context, CONTEXT_NEXT, next || 0, Heap.Types.CONTEXT);
    };

    Records.prototype.allocateEngineState = function () {
        return this.heap.allocateRecordWords(
            Heap.Types.ENGINE_STATE, ENGINE_STATE_BYTES, 0, 0, 0, 0);
    };

    Records.prototype.engineRandomState = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_RANDOM_STATE, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineExternalBufferBytes = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_EXTERNAL_BUFFER_BYTES, Heap.Types.ENGINE_STATE);
    };
    Records.prototype.setEngineExternalBufferBytes = function (state, value) {
        this.heap.writeTrustedFieldU32(state, ENGINE_EXTERNAL_BUFFER_BYTES, value, Heap.Types.ENGINE_STATE);
    };
    Records.prototype.engineExternalBufferThreshold = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_EXTERNAL_BUFFER_THRESHOLD, Heap.Types.ENGINE_STATE);
    };
    Records.prototype.engineExternalBufferRequest = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_EXTERNAL_BUFFER_REQUEST, Heap.Types.ENGINE_STATE);
    };
    Records.prototype.setEngineExternalBufferThreshold = function (state, value) {
        this.heap.writeTrustedFieldU32(state, ENGINE_EXTERNAL_BUFFER_THRESHOLD, value, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineRandomState = function (state, value) {
        this.heap.writeTrustedFieldU32(state, ENGINE_RANDOM_STATE, value, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCGeneration = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_GENERATION, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCGeneration = function (state, generation) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_GC_GENERATION, generation || 0,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCStackBase = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_STACK_BASE, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCStackLimit = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_STACK_LIMIT, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCCollections = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_COLLECTIONS, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCMarkMicroseconds = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_MARK_US, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCSweepMicroseconds = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_SWEEP_US, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCIndexMicroseconds = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_INDEX_US, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCTotalMicroseconds = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_TOTAL_US, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCMaximumPauseMicroseconds = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_MAX_PAUSE_US, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCLiveBytes = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_LIVE_BYTES, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCStressInterval = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_STRESS_INTERVAL, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.resetEngineGCStress = function (state) {
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_STRESS_REMAINING,
            this.engineGCStressInterval(state), Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCStressInterval = function (state, interval) {
        if (interval === true) interval = GC_STRESS_DEFAULT_INTERVAL;
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_STRESS_INTERVAL,
            interval, Heap.Types.ENGINE_STATE);
        this.resetEngineGCStress(state);
    };

    Records.prototype.engineGCDiagnostics = function (state) {
        return {mark: this.engineGCMarkMicroseconds(state),
                sweep: this.engineGCSweepMicroseconds(state),
                index: this.engineGCIndexMicroseconds(state),
                total: this.engineGCTotalMicroseconds(state),
                maximum: this.engineGCMaximumPauseMicroseconds(state),
                live: this.engineGCLiveBytes(state)};
    };

    Records.prototype.setEngineGCDiagnostics = function (state, diagnostics) {
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_MARK_US,
            diagnostics ? diagnostics.mark : 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_SWEEP_US,
            diagnostics ? diagnostics.sweep : 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_INDEX_US,
            diagnostics ? diagnostics.index : 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_TOTAL_US,
            diagnostics ? diagnostics.total : 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_MAX_PAUSE_US,
            diagnostics ? diagnostics.maximum : 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_LIVE_BYTES,
            diagnostics ? diagnostics.live : 0, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCRoot = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_ROOT, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCRoot = function (state, root) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_GC_ROOT, root || 0, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCContextHead = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_CONTEXT_HEAD, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCContextHead = function (state, context) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_GC_CONTEXT_HEAD, context || 0,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCNativeFunctionHead = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_NATIVE_FUNCTION_HEAD,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCNativeFunctionHead = function (
            state, callable) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_GC_NATIVE_FUNCTION_HEAD, callable || 0,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineGCRootSlotHead = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_GC_ROOT_SLOT_HEAD, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCRootSlotHead = function (state, slot) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_GC_ROOT_SLOT_HEAD, slot || 0,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineGCState = function (
            state, generation, stackBase, stackLimit, collections) {
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_GENERATION,
            generation || 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_STACK_BASE,
            stackBase || 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_STACK_LIMIT,
            stackLimit || 0, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_GC_COLLECTIONS,
            collections || 0, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.allocatePlatformServices = function () {
        return this.heap.allocateRecordWords(
            Heap.Types.PLATFORM_SERVICES, PLATFORM_SERVICES_BYTES,
            0, 0, 0, 0);
    };

    Records.prototype.setEnginePlatformServices = function (state, services) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_PLATFORM_SERVICES, services,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.enginePlatformServices = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_PLATFORM_SERVICES, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setPlatformDlsymPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_DLSYM_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformDlsymPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_DLSYM_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformDlsymPointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services,
                                               PLATFORM_DLSYM_POINTER);
    };

    Records.prototype.setPlatformArraySlicePointer = function (
            services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_ARRAY_SLICE_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformArraySlicePointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_ARRAY_SLICE_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.setPlatformArrayConcatPointer = function (
            services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_ARRAY_CONCAT_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformArrayConcatPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_ARRAY_CONCAT_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.setPlatformGettimeofdayPointer = function (
            services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_GETTIMEOFDAY_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformGettimeofdayPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_GETTIMEOFDAY_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformGettimeofdayPointerCellAddress = function (
            services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(
            services, PLATFORM_GETTIMEOFDAY_POINTER);
    };

    Records.prototype.setPlatformDateIntrinsicPointer = function (
            services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_DATE_INTRINSIC_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformDateIntrinsicPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_DATE_INTRINSIC_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.setPlatformNumericPropertyPointer = function (
            services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_NUMERIC_PROPERTY_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformNumericPropertyPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_NUMERIC_PROPERTY_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.setPlatformStrtodPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_STRTOD_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformStrtodPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_STRTOD_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformStrtodPointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services,
                                               PLATFORM_STRTOD_POINTER);
    };

    Records.prototype.setPlatformMallocPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_MALLOC_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformMallocPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_MALLOC_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformMallocPointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services,
                                               PLATFORM_MALLOC_POINTER);
    };

    Records.prototype.setPlatformFreePointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_FREE_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformFreePointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_FREE_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformFreePointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services,
                                               PLATFORM_FREE_POINTER);
    };

    Records.prototype.setPlatformSnprintfPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(
            services, PLATFORM_SNPRINTF_POINTER, pointer,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformSnprintfPointer = function (services) {
        return this.heap.readTrustedFieldU32(
            services, PLATFORM_SNPRINTF_POINTER,
            Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformSnprintfPointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services,
                                               PLATFORM_SNPRINTF_POINTER);
    };

    Records.prototype.setPlatformMemsetPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(services, PLATFORM_MEMSET_POINTER,
            pointer, Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformMemsetPointer = function (services) {
        return this.heap.readTrustedFieldU32(services,
            PLATFORM_MEMSET_POINTER, Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformMemsetPointerCellAddress = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        return this.heap.trustedPayloadAddress(services, PLATFORM_MEMSET_POINTER);
    };

    Records.prototype.setPlatformCallocPointer = function (services, pointer) {
        this.heap.writeTrustedFieldU32(services, PLATFORM_CALLOC_POINTER,
            pointer, Heap.Types.PLATFORM_SERVICES);
    };

    Records.prototype.platformCallocPointerCellAddress = function (services) {
        return this.heap.trustedPayloadAddress(services, PLATFORM_CALLOC_POINTER,
            4, Heap.Types.PLATFORM_SERVICES);
    };

    /* Native service addresses are process-local capabilities and must never
     * become persistent image data. Snapshot code brackets its memory copy
     * with these two named operations so platform layout remains private to
     * HeapRecords and the live runtime is restored exactly. */
    Records.prototype.suspendPlatformPointersForSnapshot = function (services) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        var saved = [];
        var offset = 0;
        while (offset < PLATFORM_SERVICES_BYTES) {
            saved.push(this.heap.readTrustedFieldU32(
                services, offset, Heap.Types.PLATFORM_SERVICES));
            this.heap.writeTrustedFieldU32(
                services, offset, 0, Heap.Types.PLATFORM_SERVICES);
            offset += 4;
        }
        return saved;
    };

    Records.prototype.restorePlatformPointersAfterSnapshot = function (
            services, saved) {
        this.heap.requireRecord(services, Heap.Types.PLATFORM_SERVICES);
        var offset = 0;
        var index = 0;
        while (offset < PLATFORM_SERVICES_BYTES) {
            this.heap.writeTrustedFieldU32(
                services, offset, saved[index++], Heap.Types.PLATFORM_SERVICES);
            offset += 4;
        }
    };

    Records.prototype.engineStatePayloadAddress = function (state) {
        return this.heap.trustedPayloadAddress(
            state, ENGINE_EXIT_REASON, ENGINE_STATE_BYTES,
            Heap.Types.ENGINE_STATE);
    };

    /* The standalone machine-code bootstrap reports an unsupported opcode
     * without a host VM. Expose the two diagnostic fields as one named ABI
     * description so the emitter never duplicates engine-state offsets. */
    Records.prototype.standaloneEngineDiagnosticLayout = function () {
        return {
            pc: ENGINE_PC,
            opcode: ENGINE_RESULT_CELL,
            detail: ENGINE_CALL_REJECT_REASON,
            allocation: ENGINE_ALLOCATION_FAILED,
            allocationBytes: ENGINE_ALLOCATION_REQUEST_BYTES,
            gcCollections: ENGINE_GC_COLLECTIONS,
            gcLiveBytes: ENGINE_GC_LIVE_BYTES,
            heapTail: ENGINE_NATIVE_TAIL_BUMP,
            heapLimit: ENGINE_NATIVE_TAIL_LIMIT,
            heapMaximum: ENGINE_NATIVE_MAX_LIMIT
        };
    };

    Records.prototype.standaloneEngineExecutionLayout = function () {
        return {currentFrame: ENGINE_CURRENT_FRAME};
    };

    Records.prototype.setEngineCurrentFrame = function (state, frame) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_CURRENT_FRAME, frame, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.clearEnginePropertyCache = function (state) {
        var payload = this.engineStatePayloadAddress(state);
        this.heap.memory.fill(payload + ENGINE_PROPERTY_CACHE,
            PROPERTY_CACHE_ENTRY_BYTES * PROPERTY_CACHE_ENTRY_COUNT, 0);
    };

    Records.prototype.engineExitReason = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_EXIT_REASON, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.enginePC = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_PC, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineResultCell = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_RESULT_CELL, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineInstructionCount = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_INSTRUCTIONS, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineHeapBounds = function (state, bump, limit) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_HEAP_BUMP, bump, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(
            state, ENGINE_HEAP_LIMIT, limit, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineHeapBump = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_HEAP_BUMP, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineHeapLimit = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_HEAP_LIMIT, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineNativeAllocator = function (
            state, regionEnd, freeRegion, tailBump, tailLimit, regionActive,
            retiredRegion) {
        this.heap.writeTrustedFieldU32(state, ENGINE_FREE_INDEX_VALID, 0,
            Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_REGION_END,
            regionEnd, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_FREE_REGION,
            freeRegion, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_TAIL_BUMP,
            tailBump, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_TAIL_LIMIT,
            tailLimit, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_REGION_ACTIVE,
            regionActive, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_RETIRED_REGION,
            retiredRegion || 0, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineNativeFreeRegion = function (state, region) {
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_FREE_REGION,
            region, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineFreeIndexValid = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_FREE_INDEX_VALID);
    };
    Records.prototype.engineFreeBinHead = function (state, bin) {
        return this.heap.readTrustedFieldU32(state, ENGINE_FREE_BIN_HEADS + bin * Heap.WORD_BYTES);
    };
    Records.prototype.engineFreeBinBitmap = function (state, word) {
        return this.heap.readTrustedFieldU32(state, ENGINE_FREE_BIN_BITMAP + word * Heap.WORD_BYTES);
    };
    Records.prototype.engineFreeBinSummary = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_FREE_BIN_SUMMARY);
    };
    Records.prototype.engineReserveFreeBinSummary = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_RESERVE_FREE_BIN_SUMMARY);
    };
    Records.prototype.freeRegionPrevious = function (region) {
        return this.heap.readTrustedFieldU32(region, FREE_REGION_PREVIOUS - Heap.HEADER_SIZE);
    };
    Records.prototype.freeBinNext = function (region) {
        return this.heap.readTrustedFieldU32(region, FREE_BIN_NEXT - Heap.HEADER_SIZE);
    };
    Records.prototype.freeBinPrevious = function (region) {
        return this.heap.readTrustedFieldU32(region, FREE_BIN_PREVIOUS - Heap.HEADER_SIZE);
    };

    /* Optional structural audit, shared by --vm-verify-heap and inspectors.
     * This checks derived ownership, not a particular allocation choice. */
    Records.prototype.verifyNativeFreeIndex = function (state) {
        if (!this.engineFreeIndexValid(state)) return {valid: false, regions: 0, bins: 0};
        var globalRegions = {}, binRegions = {}, globalCount = 0, binCount = 0;
        var region = this.engineNativeFreeRegion(state), previous = 0;
        while (region) {
            var header = this.heap.inspectRecordHeader(region);
            if (header.type !== Heap.Types.FREE || header.flags !== 0 ||
                    header.size < MIN_NATIVE_REGION_BYTES || globalRegions["$" + region] ||
                    this.freeRegionPrevious(region) !== previous) {
                throw new Error("corrupt native free-region chain at " + region);
            }
            globalRegions["$" + region] = true;
            globalCount++;
            previous = region;
            region = this.heap.freeRecordNext(region);
        }
        var expectedWords = [], expectedSummaries = [0, 0], usedBins = 0;
        var maximum = this.engineNativeMaximumLimit(state);
        var reservedStart = maximum - (maximum >>> Records.KernelConstants.NATIVE_LARGE_SPAN_RESERVE_SHIFT);
        for (var bin = 0; bin < NATIVE_FREE_DOMAIN_COUNT * NATIVE_FREE_DOMAIN_BIN_STRIDE; bin++) {
            var domain = Math.floor(bin / NATIVE_FREE_DOMAIN_BIN_STRIDE);
            var sizeClass = bin % NATIVE_FREE_DOMAIN_BIN_STRIDE;
            var lower, width;
            if (sizeClass < NATIVE_FREE_SMALL_COUNT) {
                lower = MIN_NATIVE_REGION_BYTES + sizeClass * Heap.RECORD_ALIGNMENT;
                width = Heap.RECORD_ALIGNMENT;
            } else {
                var large = sizeClass - NATIVE_FREE_SMALL_COUNT;
                var level = (large >>> NATIVE_FREE_SUBCLASS_BITS) + NATIVE_FREE_LARGE_MIN_SHIFT;
                width = 1 << (level - NATIVE_FREE_SUBCLASS_BITS);
                lower = (1 << level) + (large & (NATIVE_FREE_SUBCLASS_COUNT - 1)) * width;
            }
            region = this.engineFreeBinHead(state, bin);
            previous = 0;
            if (region) {
                var word = bin >>> 5;
                expectedWords[word] = (expectedWords[word] || 0) | (1 << (bin & 31));
                if (sizeClass >= NATIVE_FREE_BIN_COUNT) throw new Error("native free index uses padding class");
                expectedSummaries[domain] |= 1 << (sizeClass >>> 5);
                usedBins++;
            }
            while (region) {
                if (!globalRegions["$" + region] || binRegions["$" + region] ||
                        this.freeBinPrevious(region) !== previous) {
                    throw new Error("corrupt native free bin " + bin + " at " + region);
                }
                var size = this.heap.freeRecordSize(region);
                var expectedDomain = maximum && region >= reservedStart ?
                    Records.KernelConstants.NATIVE_FREE_RESERVED_DOMAIN : Records.KernelConstants.NATIVE_FREE_ORDINARY_DOMAIN;
                if (size < lower || size >= lower + width ||
                        domain !== expectedDomain ||
                        (sizeClass >= NATIVE_FREE_SMALL_COUNT && size <= NATIVE_FREE_SMALL_MAX)) {
                    throw new Error("native free region " + region + " in wrong size class " + bin);
                }
                binRegions["$" + region] = true;
                binCount++;
                previous = region;
                region = this.freeBinNext(region);
            }
        }
        if (globalCount !== binCount) throw new Error("native free-bin coverage mismatch");
        for (var bitmapWord = 0; bitmapWord < NATIVE_FREE_DOMAIN_COUNT * NATIVE_FREE_BITMAP_WORDS; bitmapWord++) {
            if (this.engineFreeBinBitmap(state, bitmapWord) !== ((expectedWords[bitmapWord] || 0) >>> 0)) {
                throw new Error("native free-bin bitmap mismatch at word " + bitmapWord);
            }
        }
        if (this.engineFreeBinSummary(state) !== (expectedSummaries[Records.KernelConstants.NATIVE_FREE_ORDINARY_DOMAIN] >>> 0) ||
                this.engineReserveFreeBinSummary(state) !== (expectedSummaries[Records.KernelConstants.NATIVE_FREE_RESERVED_DOMAIN] >>> 0)) {
            throw new Error("native free-bin summary mismatch");
        }
        return {valid: true, regions: globalCount, bins: usedBins};
    };

    Records.prototype.engineNativeRetiredRegion = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_NATIVE_RETIRED_REGION, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeTailLimit = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_NATIVE_TAIL_LIMIT, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineNativeRetiredRegion = function (state, region) {
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_RETIRED_REGION,
            region, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineNativeTailBounds = function (
            state, bump, limit) {
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_TAIL_BUMP,
            bump, Heap.Types.ENGINE_STATE);
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_TAIL_LIMIT,
            limit, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineNativeMaximumLimit = function (state, limit) {
        this.heap.writeTrustedFieldU32(state, ENGINE_NATIVE_MAX_LIMIT,
            limit, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeMaximumLimit = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_NATIVE_MAX_LIMIT,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeFreeRegion = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_NATIVE_FREE_REGION,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeRegionEnd = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_NATIVE_REGION_END,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeRegionActive = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_NATIVE_REGION_ACTIVE, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineNativeTailBump = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_NATIVE_TAIL_BUMP,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineAllocationFailed = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_ALLOCATION_FAILED,
            Heap.Types.ENGINE_STATE);
    };
    Records.prototype.engineAllocationRequestBytes = function (state) {
        return this.heap.readTrustedFieldU32(state, ENGINE_ALLOCATION_REQUEST_BYTES,
            Heap.Types.ENGINE_STATE);
    };
    Records.prototype.setEngineAllocationRequestBytes = function (state, bytes) {
        this.heap.writeTrustedFieldU32(state, ENGINE_ALLOCATION_REQUEST_BYTES, bytes,
            Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineCurrentFrame = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_CURRENT_FRAME, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineCallRejectReason = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_CALL_REJECT_REASON, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.engineFreeFrame = function (state) {
        return this.heap.readTrustedFieldU32(
            state, ENGINE_FREE_FRAME, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.setEngineFreeFrame = function (state, frame) {
        this.heap.writeTrustedFieldU32(
            state, ENGINE_FREE_FRAME, frame, Heap.Types.ENGINE_STATE);
    };

    Records.prototype.cachedFrameNext = function (frame) {
        return this.heap.readTrustedFieldU32(
            frame, FRAME_PROGRAM, Heap.Types.FREE);
    };

    Records.prototype.engineOpcodeCount = function (state, opcode) {
        if (opcode < 0 || opcode >= ENGINE_OPCODE_COUNT) return 0;
        return this.heap.readTrustedFieldU32(
            state, ENGINE_OPCODE_COUNTS + opcode * 4,
            Heap.Types.ENGINE_STATE);
    };

    /* Enumerate the authoritative outgoing guest-heap edges of one record.
     * Layout knowledge stays in this accessor module; collectors and heap
     * inspectors never duplicate offsets. */
    /* Stateless traversal helpers: visiting a record must not allocate a
     * fresh helper closure/activation graph for the collector to reclaim. */
    function visitHeapReference(visit, target) {
        if (target) visit(target);
    }

    function visitHeapCell(records, visit, cellAddress) {
        if (records.cells.tagAt(cellAddress) === ValueCells.Tags.REFERENCE) {
            visitHeapReference(visit, records.cells.referenceAddressAt(cellAddress));
        }
    }

    function visitHeapObjectEdges(records, visit, address) {
        visitHeapReference(visit, records.objectPrototype(address));
        visitHeapReference(visit, records.objectPropertyHead(address));
    }

    Records.prototype.visitReferences = function (address, visit, cellVisitor) {
        var records = this;
        var visitCell = cellVisitor || visitHeapCell;
        var type = this.heap.recordType(address);
        if (type === Heap.Types.OBJECT) {
            visitHeapObjectEdges(records, visit, address);
            visitHeapReference(visit, records.objectPropertyIndex(address));
        } else if (type === Heap.Types.ARRAY) {
            visitHeapObjectEdges(records, visit, address);
            visitHeapReference(visit, records.arrayElements(address));
            var argumentsEnvironment = records.arrayReserved(address);
            if (argumentsEnvironment && argumentsEnvironment !== 4294967295) {
                visitHeapReference(visit, argumentsEnvironment);
            }
        } else if (type === Heap.Types.NATIVE_FUNCTION ||
                   type === Heap.Types.BYTECODE_FUNCTION) {
            visitHeapObjectEdges(records, visit, address);
            visitHeapReference(visit, records.functionClosure(address));
            if (type === Heap.Types.BYTECODE_FUNCTION) {
                visitHeapReference(visit, records.functionMetadata(address));
            }
            visitHeapReference(visit, records.functionHomeContext(address));
            if (type === Heap.Types.NATIVE_FUNCTION) {
                visitHeapReference(visit, records.functionGCNext(address));
            }
        } else if (type === Heap.Types.ENVIRONMENT) {
            visitHeapReference(visit, records.environmentParent(address));
            visitHeapReference(visit, records.environmentProgram(address));
            visitHeapReference(visit, records.environmentScopeData(address));
            visitHeapReference(visit, records.environmentArgumentMap(address));
            var environmentIndex = 0;
            while (environmentIndex < records.environmentSlotCount(address)) {
                visitCell(records, visit, records.environmentCell(address, environmentIndex++));
            }
        } else if (type === Heap.Types.PROPERTY_STORAGE) {
            visitHeapReference(visit, records.propertyStorageHashIndex(address));
            var propertyEntry = 1;
            var usedProperties = records.propertyStorageLength(address);
            var propertyLimit = cellVisitor ? records.propertyStorageCapacity(address) : usedProperties;
            while (propertyEntry <= propertyLimit) {
                var entryKey = propertyEntry <= usedProperties ?
                    records.propertyStorageKey(address, propertyEntry) : 0;
                if (entryKey) {
                    visitHeapReference(visit, entryKey);
                    visitHeapReference(visit, records.propertyStorageSetter(address, propertyEntry));
                    visitCell(records, visit, records.propertyStorageValueCell(address, propertyEntry));
                } else if (cellVisitor) {
                    visitCell(records, visit,
                        records.propertyStorageAllocatedValueCell(address, propertyEntry), true);
                }
                propertyEntry++;
            }
        } else if (type === Heap.Types.PROPERTY) {
            visitHeapReference(visit, records.propertyNext(address));
            visitHeapReference(visit, records.propertyKey(address));
            visitCell(records, visit, records.propertyValueCell(address));
            if (records.propertyAttributes(address) & ATTR_ACCESSOR) {
                visitHeapReference(visit, records.propertySetter(address));
            }
        } else if (type === Heap.Types.STRING &&
                   records.stringIsRope(address)) {
            visitHeapReference(visit, records.stringRopeLeft(address));
            visitHeapReference(visit, records.stringRopeRight(address));
        } else if (type === Heap.Types.STRING &&
                   records.stringIsSlice(address)) {
            visitHeapReference(visit, records.stringSliceBacking(address));
        } else if (type === Heap.Types.REGEXP) {
            visitHeapReference(visit, this.heap.readTrustedFieldU32(
                address, REGEXP_PATTERN, Heap.Types.REGEXP));
            visitHeapReference(visit, this.heap.readTrustedFieldU32(
                address, REGEXP_FLAGS, Heap.Types.REGEXP));
            visitHeapObjectEdges(records, visit, address);
        } else if (type === Heap.Types.BUFFER_VIEW) {
            visitHeapReference(visit, records.bufferViewBacking(address));
            visitHeapReference(visit, this.heap.readTrustedFieldU32(
                address, BUFFER_VIEW_PROTOTYPE, Heap.Types.BUFFER_VIEW));
            visitHeapReference(visit, records.objectPropertyHead(address));
        } else if (type === Heap.Types.BUFFER_BACKING) {
            visitHeapReference(visit, records.bufferBackingMetadata(address));
        } else if (type === Heap.Types.ROOT_SLOT) {
            visitCell(records, visit, this.heap.trustedPayloadAddress(address, 0));
            visitHeapReference(visit, records.rootSlotNext(address));
        } else if (type === Heap.Types.VALUE_VECTOR) {
            if (this.heap.flags(address) & VECTOR_BACKED_FLAG) visitHeapReference(visit, records.vectorBacking(address));
            var vectorIndex = 0;
            var vectorLength = records.vectorLength(address);
            var vectorLimit = cellVisitor ? records.vectorCapacity(address) : vectorLength;
            while (vectorIndex < vectorLimit) {
                visitCell(records, visit, records.vectorCell(address, vectorIndex),
                    vectorIndex >= vectorLength);
                vectorIndex++;
            }
        } else if (type === Heap.Types.INTEGER_VECTOR) {
            visitHeapReference(visit, records.integerVectorExecutionCache(address));
        } else if (type === Heap.Types.CONSTANT_POOL) {
            var cachedConstants = records.constantPoolExecutionCache(address);
            if (cachedConstants) visitHeapReference(visit, cachedConstants);
            else {
                for (var constantIndex = 0; constantIndex < records.constantPoolLength(address); constantIndex++) {
                    if (records.constantPoolTag(address, constantIndex) === ValueCells.Tags.REFERENCE) {
                        visitHeapReference(visit, records.constantPoolLow(address, constantIndex));
                    }
                }
            }
        } else if (type === Heap.Types.FRAME) {
            visitHeapReference(visit, records.frameProgram(address));
            visitHeapReference(visit, records.frameEnvironment(address));
            visitHeapReference(visit, records.frameCaller(address));
            visitHeapReference(visit, records.frameHandler(address));
            visitHeapReference(visit, records.frameContext(address));
            visitHeapReference(visit, records.frameCallable(address));
            visitHeapReference(visit, records.frameIncomingDescriptors(address));
            var registerIndex = 0;
            while (registerIndex < records.frameRegisterCount(address)) {
                visitCell(records, visit, records.frameRegisterCell(address, registerIndex++));
            }
            var incomingIndex = 0;
            while (incomingIndex < records.frameIncomingCount(address)) {
                visitCell(records, visit, records.frameIncomingArgumentCell(address, incomingIndex++));
            }
            if (cellVisitor) {
                var usedFrameCells = records.frameRegisterCount(address);
                if (!records.frameIncomingDescriptors(address)) usedFrameCells += records.frameIncomingCount(address);
                var allocatedFrameCells = records.frameStorageCapacity(address);
                while (usedFrameCells < allocatedFrameCells) {
                    visitCell(records, visit, records.frameStorageCell(address, usedFrameCells++), true);
                }
            }
        } else if (type === Heap.Types.BYTECODE) {
            visitHeapReference(visit, records.bytecodeExecutionCache(address));
            if ((this.heap.flags(address) & BYTECODE_STORAGE_FLAG_MASK) === BYTECODE_BACKED_FLAG) visitHeapReference(visit, records.bytecodeBacking(address));
        } else if (type === Heap.Types.PROGRAM) {
            visitHeapReference(visit, records.programBytecode(address));
            visitHeapReference(visit, records.programConstants(address));
            visitHeapReference(visit, records.programConstantRegisters(address));
            visitHeapReference(visit, records.programBindingRegisters(address));
            visitHeapReference(visit, records.programBindingNames(address));
            visitHeapReference(visit, records.programBindingIndex(address));
            visitHeapReference(visit, records.programParameterSlots(address));
            visitHeapReference(visit, records.programSource(address));
            visitHeapReference(visit, records.programDebugReference(address));
            visitHeapReference(visit, records.programActivationLayout(address));
            visitHeapReference(visit, records.programSelfBindingName(address));
        } else if (type === Heap.Types.CONTEXT) {
            visitHeapReference(visit, records.contextGlobal(address));
            visitHeapReference(visit, records.contextActiveFrame(address));
            visitHeapReference(visit, records.contextNext(address));
        } else if (type === Heap.Types.HANDLER) {
            visitHeapReference(visit, this.heap.readTrustedFieldU32(
                address, HANDLER_NEXT, Heap.Types.HANDLER));
            visitHeapReference(visit, records.handlerEnvironment(address));
        } else if (type === Heap.Types.ENGINE_STATE) {
            visitHeapReference(visit, records.engineCurrentFrame(address));
            visitHeapReference(visit, records.enginePlatformServices(address));
            visitHeapReference(visit, records.engineGCRoot(address));
            visitHeapReference(visit, records.engineGCContextHead(address));
            visitHeapReference(visit, records.engineGCNativeFunctionHead(address));
            visitHeapReference(visit, records.engineGCRootSlotHead(address));
        }
    };

    function ignoreSnapshotReference() {}
    function canonicalizeSnapshotCell(records, visit, address, inactive) {
        records.cells.canonicalizeAt(address, inactive);
    }

    Records.prototype.canonicalizeSnapshotValues = function () {
        var records = this;
        this.heap.visitRecords(function (address, type) {
            if (type === Heap.Types.FREE) return;
            records.visitReferences(address, ignoreSnapshotReference, canonicalizeSnapshotCell);
            if (type === Heap.Types.CONSTANT_POOL) records.canonicalizeConstantPoolPayload(address);
        });
    };

    Records.prototype.canonicalizeConstantPoolPayload = function (pool) {
        var length = this.constantPoolLength(pool), base = this.constantPoolDataAddress(pool);
        for (var index = 0; index < length; index++) {
            var tag = this.constantPoolTag(pool, index);
            if (tag !== ValueCells.Tags.INT32 && tag !== ValueCells.Tags.DOUBLE &&
                    tag !== ValueCells.Tags.REFERENCE) {
                this.heap.memory.writeU32Trusted(base + index * CONSTANT_POOL_PAYLOAD_BYTES, 0);
            }
        }
    };

    /* These overlapping scratch areas can contain raw binary64/timeval data,
     * not necessarily tagged cells. Exclude them as a serialization transaction
     * and restore exactly; normal tracing must not interpret their words. */
    Records.prototype.suspendEngineScratchForSnapshot = function (engine) {
        var words = [], offset = ENGINE_SCRATCH_LEFT;
        while (offset < ENGINE_PLATFORM_SERVICES) {
            words.push(this.heap.readTrustedFieldU32(engine, offset, Heap.Types.ENGINE_STATE));
            this.heap.writeTrustedFieldU32(engine, offset, 0, Heap.Types.ENGINE_STATE);
            offset += Heap.WORD_BYTES;
        }
        return words;
    };
    Records.prototype.restoreEngineScratchAfterSnapshot = function (engine, words) {
        var index = 0;
        while (index < words.length) {
            this.heap.writeTrustedFieldU32(engine, ENGINE_SCRATCH_LEFT + index * Heap.WORD_BYTES,
                words[index], Heap.Types.ENGINE_STATE);
            index++;
        }
    };

    function propertyHeadOffset(type) {
        if (type === Heap.Types.OBJECT || type === Heap.Types.ARRAY ||
            type === Heap.Types.NATIVE_FUNCTION ||
            type === Heap.Types.BYTECODE_FUNCTION) return OBJECT_PROPERTIES;
        if (type === Heap.Types.REGEXP) return REGEXP_PROPERTIES;
        if (type === Heap.Types.BUFFER_VIEW) return BUFFER_VIEW_PROPERTIES;
        throw new TypeError("record cannot contain object properties");
    }

    root.GuestVMHeapRecords = Records;
    if (typeof module !== "undefined" && module.exports) module.exports = Records;
}(this));
