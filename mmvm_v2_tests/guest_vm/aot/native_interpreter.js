/* Shared kernel-dialect bytecode dispatch engine. The JavaScript backend is
 * the Node/reference implementation; MMVM installs the same IR as native i386. */
(function (root) {
    var KernelCompiler = root.GuestVMKernelCompiler;
    var JSBackend = root.GuestVMKernelJSBackend;
    var X86Backend = root.GuestVMKernelX86Backend;
    var Bytecode = root.GuestVMBytecode;
    var HeapSweeper = root.GuestVMHeapSweeper;
    var NativeIntrinsics = root.GuestVMNativeIntrinsics;
    var Binary64 = root.GuestVMBinary64;
    var ValueCells = root.GuestVMValueCells;
    var HeapRecords = root.GuestVMHeapRecords;
    var NativeFreeIndexKernels = root.GuestVMNativeFreeIndexKernel;
    var PropertyStorageKernels = root.GuestVMPropertyStorageKernel;
    var PropertySemantics = root.GuestVMPropertySemanticsKernel;
    var StringKeyKernels = root.GuestVMStringKeyKernel;
    var NumberFormatKernels = root.GuestVMNumberFormatKernel;
    var ObjectOperationKernels = root.GuestVMObjectOperationsKernel;
    var PropertyOperations = root.GuestVMPropertyOperationsRuntime;
    var MemoryTransferKernels = root.GuestVMMemoryTransferKernel;
    var LexicalEnvironmentKernels = root.GuestVMLexicalEnvironmentKernel;
    var ProgramStorageKernels = root.GuestVMProgramStorageKernel;
    var DateKernels = root.GuestVMDateKernel;
    var DispatchKernels = root.GuestVMInterpreterDispatchKernel;
    var IntrinsicKernels = root.GuestVMIntrinsicKernel;
    if (typeof module !== "undefined" && module.exports) {
        KernelCompiler = require("./kernel_compiler.js");
        JSBackend = require("./backend_js.js");
        X86Backend = require("./backend_x86.js");
        Bytecode = require("../bytecode.js");
        HeapSweeper = require("./heap_sweeper.js");
        NativeIntrinsics = require("../native_intrinsics.js");
        Binary64 = require("../binary64.js");
        ValueCells = require("../value_cell.js");
        HeapRecords = require("../heap_records.js");
        NativeFreeIndexKernels = require("../native_free_index_kernel.js");
        PropertyStorageKernels = require("../property_storage_kernel.js");
        PropertySemantics = require("../property_semantics_kernel.js");
        StringKeyKernels = require("../string_key_kernel.js");
        NumberFormatKernels = require("../number_format_kernel.js");
        ObjectOperationKernels = require("../object_operations_kernel.js");
        PropertyOperations = require("../property_operations_runtime.js");
        MemoryTransferKernels = require("../memory_transfer_kernel.js");
        LexicalEnvironmentKernels = require("../lexical_environment_kernel.js");
        ProgramStorageKernels = require("../program_storage_kernel.js");
        DateKernels = require("../date_kernel.js");
        DispatchKernels = require("../interpreter_dispatch_kernel.js");
        IntrinsicKernels = require("../intrinsic_kernel.js");
    }

    var HeapSizePolicy = HeapRecords.HeapSizePolicy;
    var IntrinsicCallLayout = NativeIntrinsics.CallMetadata;

    var floorDivideDateIntegerKernel = DateKernels.functions.floorDivideDateIntegerKernel;
    var dateLeapYearKernel = DateKernels.functions.dateLeapYearKernel;
    var dateDayFromYearKernel = DateKernels.functions.dateDayFromYearKernel;
    var dateDaysBeforeMonthKernel = DateKernels.functions.dateDaysBeforeMonthKernel;
    var dateYearFromDayKernel = DateKernels.functions.dateYearFromDayKernel;
    var dateMonthFromDayKernel = DateKernels.functions.dateMonthFromDayKernel;
    var dateWithinDayUnitKernel = DateKernels.functions.dateWithinDayUnitKernel;
    var dateArgumentIntegerKernel = DateKernels.functions.dateArgumentIntegerKernel;
    var dateAddIntegerComponentKernel = DateKernels.functions.dateAddIntegerComponentKernel;
    var dateReceiverValueCellKernel = DateKernels.functions.dateReceiverValueCellKernel;
    var dateTimeClipKernel = DateKernels.functions.dateTimeClipKernel;
    var dateIntrinsicKernel = DateKernels.functions.dateIntrinsicKernel;
    var dateNumericValueCellKernel = DateKernels.functions.dateNumericValueCellKernel;

    var interpreterKernel = DispatchKernels.functions.interpreterKernel;
    var intrinsicCallKernel = IntrinsicKernels.functions.intrinsicCallKernel;
    var argumentRegisterTailKernel = IntrinsicKernels.functions.argumentRegisterTailKernel;
    var functionToStringKernel = IntrinsicKernels.functions.functionToStringKernel;
    var ffiCallKernel = IntrinsicKernels.functions.ffiCallKernel;
    var arrayLengthArgumentKernel = IntrinsicKernels.functions.arrayLengthArgumentKernel;
    var arrayConstructorKernel = IntrinsicKernels.functions.arrayConstructorKernel;
    var stringConstructorKernel = IntrinsicKernels.functions.stringConstructorKernel;
    var objectHasOwnPropertyKernel = IntrinsicKernels.functions.objectHasOwnPropertyKernel;
    var ensureArrayCapacityKernel = IntrinsicKernels.functions.ensureArrayCapacityKernel;
    var growArrayCapacityKernel = IntrinsicKernels.functions.growArrayCapacityKernel;
    var setArrayLengthKernel = IntrinsicKernels.functions.setArrayLengthKernel;
    var typedArraySetKernel = IntrinsicKernels.functions.typedArraySetKernel;
    var arrayIntrinsicKernel = IntrinsicKernels.functions.arrayIntrinsicKernel;
    var findStrictValueInVectorKernel = IntrinsicKernels.functions.findStrictValueInVectorKernel;
    var relativeIndexKernel = IntrinsicKernels.functions.relativeIndexKernel;
    var typedArrayElementBytesKernel = IntrinsicKernels.functions.typedArrayElementBytesKernel;
    var bufferBackingRecordBytesKernel = IntrinsicKernels.functions.bufferBackingRecordBytesKernel;
    var reserveExternalBufferKernel = IntrinsicKernels.functions.reserveExternalBufferKernel;
    var refreshExternalBufferThresholdKernel = IntrinsicKernels.functions.refreshExternalBufferThresholdKernel;
    var initializeBufferBackingKernel = IntrinsicKernels.functions.initializeBufferBackingKernel;
    var allocateArrayBufferKernel = IntrinsicKernels.functions.allocateArrayBufferKernel;
    var allocateTypedArrayViewKernel = IntrinsicKernels.functions.allocateTypedArrayViewKernel;
    var typedArrayLengthArgumentKernel = IntrinsicKernels.functions.typedArrayLengthArgumentKernel;
    var clampedByteValueKernel = IntrinsicKernels.functions.clampedByteValueKernel;
    var writeTypedArrayElementKernel = IntrinsicKernels.functions.writeTypedArrayElementKernel;
    var typedArrayConstructorKernel = IntrinsicKernels.functions.typedArrayConstructorKernel;
    var readTypedArrayElementKernel = IntrinsicKernels.functions.readTypedArrayElementKernel;
    var bufferAllocKernel = IntrinsicKernels.functions.bufferAllocKernel;
    var allocateBufferKernel = IntrinsicKernels.functions.allocateBufferKernel;
    var bufferConstructorKernel = IntrinsicKernels.functions.bufferConstructorKernel;
    var bufferIntrinsicKernel = IntrinsicKernels.functions.bufferIntrinsicKernel;
    var bufferCopyKernel = IntrinsicKernels.functions.bufferCopyKernel;
    var roundLargeNumberKernel = IntrinsicKernels.functions.roundLargeNumberKernel;
    var mathPowerNumericInputsKernel = IntrinsicKernels.functions.mathPowerNumericInputsKernel;
    var mathIntrinsicKernel = IntrinsicKernels.functions.mathIntrinsicKernel;
    var numberCellToStringKernel = IntrinsicKernels.functions.numberCellToStringKernel;
    var unsignedRadixQuotientKernel = IntrinsicKernels.functions.unsignedRadixQuotientKernel;
    var integerRadixStringKernel = IntrinsicKernels.functions.integerRadixStringKernel;
    var unsignedRadixStringKernel = IntrinsicKernels.functions.unsignedRadixStringKernel;
    var numberToStringKernel = IntrinsicKernels.functions.numberToStringKernel;
    var numberFormatKernel = IntrinsicKernels.functions.numberFormatKernel;

    /* Runs before the anonymous heap exists. Inspect only shell options;
     * neither script arguments nor -e/-f operands are VM configuration. */
    function startupHeapMaximumKernel(argc, argv, defaultMaximum, imageBytes) {
        var maximum = defaultMaximum;
        var index = 0;
        while (index < argc) {
            var option = loadRaw32(argv + index * RecordLayout.HEAP_WORD_BYTES);
            index = index + 1;
            if (nativeCStringEquals(option, "--vm-max-heap-mib")) {
                if (index >= argc) return 0;
                var text = loadRaw32(argv + index * RecordLayout.HEAP_WORD_BYTES);
                index = index + 1;
                var value = 0;
                var position = 0;
                var character = loadRaw8(text);
                if (character === 0) return 0;
                while (character !== 0) {
                    if (character < "0".charCodeAt(0)) return 0;
                    if (character > "9".charCodeAt(0)) return 0;
                    value = value * 10 + character - "0".charCodeAt(0);
                    if (value > HeapSizePolicy.MAXIMUM_MIB) return 0;
                    position = position + 1;
                    character = loadRaw8(text + position);
                }
                if (value < HeapSizePolicy.MINIMUM_MIB) return 0;
                maximum = value * HeapSizePolicy.MIB;
            } else if (nativeCStringEquals(option, "-e") ||
                       nativeCStringEquals(option, "-f")) {
                index = index + 1;
            } else if (nativeCStringEquals(option, "--no-ion")) {
                /* Compatibility shell option, with no operand. */
            } else index = argc;
        }
        if (maximum < imageBytes) return 0;
        return maximum;
    }

    function startupHeapCapacityKernel(maximum) {
        var rounding = (1 << HeapSizePolicy.COLLECTOR_RESERVATION_SHIFT) - 1;
        var workspace = (maximum + rounding) >>> HeapSizePolicy.COLLECTOR_RESERVATION_SHIFT;
        workspace = (workspace + RecordLayout.RECORD_ALIGNMENT_MASK) &
            ~RecordLayout.RECORD_ALIGNMENT_MASK;
        if (workspace < HeapSizePolicy.MINIMUM_COLLECTOR_BYTES) {
            workspace = HeapSizePolicy.MINIMUM_COLLECTOR_BYTES;
        }
        return maximum + workspace;
    }

    function configureStartupHeapKernel(heapBase, state, maximum) {
        if (engineExternalBufferBytes(heapBase, state) > maximum) return 0;
        if (engineExternalBufferThreshold(heapBase, state) > maximum) {
            setEngineExternalBufferThreshold(heapBase, state, maximum);
        }
        /* A smaller live maximum must also cap the image's initial pressure
         * limits; otherwise an allocation could cross the new mapping before
         * it ever reaches the logical-growth path. */
        if (engineHeapLimit(heapBase, state) > maximum) {
            setEngineHeapLimit(heapBase, state, maximum);
        }
        if (engineNativeTailLimit(heapBase, state) > maximum) {
            setEngineNativeTailLimit(heapBase, state, maximum);
        }
        setEngineNativeMaximumLimit(heapBase, state, maximum);
        setEngineGCStackBase(heapBase, state, maximum);
        setEngineGCStackLimit(heapBase, state, startupHeapCapacityKernel(maximum));
        return 1;
    }

    /* Serialized external pointers are image-relative payload offsets. Rebind
     * them without changing either file bytes or live record addresses. */
    function rebindStartupBuffersKernel(heapBase, imageBase, heapLength,
                                        services, memcpyPointer) {
        var address = RecordLayout.HEAP_FIRST_RECORD;
        var callocPointer = platformCallocPointer(heapBase, services);
        var freePointer = platformFreePointer(heapBase, services);
        while (address < heapLength) {
            if (recordType(heapBase, address) === RecordLayout.HEAP_TYPE_BUFFER_BACKING) {
                var pointer = heapBase + address + RecordLayout.BUFFER_BACKING_DATA;
                if ((recordFlags(heapBase, address) & RecordLayout.BUFFER_BACKING_EXTERNAL_FLAG) !== 0) {
                    var length = bufferBackingLength(heapBase, address);
                    pointer = callNativeI32(callocPointer, length, 1);
                    if (pointer === 0) {
                        var previous = RecordLayout.HEAP_FIRST_RECORD;
                        while (previous < address) {
                            if (recordType(heapBase, previous) === RecordLayout.HEAP_TYPE_BUFFER_BACKING) {
                                if ((recordFlags(heapBase, previous) & RecordLayout.BUFFER_BACKING_EXTERNAL_FLAG) !== 0) {
                                    var freed = callNativeI32(freePointer, bufferBackingPointer(heapBase, previous));
                                }
                            }
                            previous = previous + recordSize(heapBase, previous);
                        }
                        return 0;
                    }
                    var copied = callNativeI32(memcpyPointer, pointer,
                        imageBase + bufferBackingPointer(heapBase, address), length);
                }
                setBufferBackingPointer(heapBase, address, pointer);
            }
            address = address + recordSize(heapBase, address);
        }
        return 1;
    }

    var heapMarkKernel = HeapSweeper.markKernel;
    var namedPropertyOwnerKernel = PropertySemantics.createNamedPropertyOwnerResolver(
        PropertyStorageKernels.findOwnPropertyEntryKernel,
        ObjectOperationKernels.functions.objectPrototypeReferenceKernel,
        PropertyStorageKernels.findPrototypeOwnPropertyEntryKernel);
    var namedPrototypePropertyOwnerKernel = namedPropertyOwnerKernel.prototypeLookup;
    var heapSweepKernel = HeapSweeper.sweepKernel;
    var BUFFER_BACKING_EXTERNAL_FLAG = HeapRecords.KernelConstants.BUFFER_BACKING_EXTERNAL_FLAG;
    var LARGE_BUFFER_BYTES = HeapRecords.KernelConstants.LARGE_BUFFER_BYTES;
    var PREFERRED_NATIVE_REGION_BYTES = HeapRecords.KernelConstants.PREFERRED_NATIVE_REGION_BYTES;
    var NATIVE_LARGE_SPAN_RESERVE_SHIFT = HeapRecords.KernelConstants.NATIVE_LARGE_SPAN_RESERVE_SHIFT;
    /* Internal transition, consumed by executeInterpreterTransitionsKernel;
     * unlike observable exits this never returns to the embedder. */
    var NATIVE_INTERNAL_RESUME = 4;
    var PropertyInstructionResult = {COMPLETED: 1, FRAME_ENTERED: 2};
    var GlobalDeclarationResult = {UNSUPPORTED: 0, COMPLETED: 1, RETRY_ALLOCATION: 2, REJECTED: 3};
    var OwnDataProbeResult = {NEEDS_FULL_LOOKUP: 0, COMPLETED: 1, OWN_ENTRY_ABSENT: 2};
    var CallArgumentMode = {REGISTERS: 0, VALUES: 1, SINGLE_CELL: 2, ARRAY: 3,
        BORROWED_REGISTERS: 4, KIND_MASK: 3};
    var OP_ADD_INT32 = Bytecode.ADD_INT32;
    var OP_SUBTRACT_INT32 = Bytecode.SUBTRACT_INT32;
    var OP_TO_INT32 = Bytecode.TO_INT32;
    var OP_PUSH_CATCH_SCOPE = Bytecode.PUSH_CATCH_SCOPE;
    var OP_DEFINE_DATA_PROPERTY = Bytecode.DEFINE_DATA_PROPERTY;
    var OP_LAST = Bytecode.NAMES.length - 1;
    var BYTECODE_REGISTER_SCALE = ValueCells.PAYLOAD_BYTES;
    var BYTECODE_LAYOUT_WIDTH = Bytecode.NATIVE_LAYOUT.WIDTH;
    var BYTECODE_LAYOUT_REGISTER_MASK = Bytecode.NATIVE_LAYOUT.REGISTER_MASK;
    var BYTECODE_LAYOUT_STRIDE = Bytecode.NATIVE_LAYOUT.STRIDE;
    var CELL_INT32 = ValueCells.Tags.INT32;
    var CELL_DOUBLE = ValueCells.Tags.DOUBLE;
    var CELL_TRUE = ValueCells.Tags.TRUE;
    var CELL_FALSE = ValueCells.Tags.FALSE;
    var CELL_NULL = ValueCells.Tags.NULL;
    var CELL_UNDEFINED = ValueCells.Tags.UNDEFINED;
    var DECIMAL_RADIX = 10;
    var ASCII_MINUS = 45;
    var ASCII_ZERO = 48;
    var DEFINE_PROPERTY_REJECTED = 3;

    var Exit = {BUDGET: 1, RETURN: 2, UNSUPPORTED: 3, ALLOCATION: 4};
    var RecordLayout = HeapRecords.KernelConstants;
    var DiagnosticLayout = HeapRecords.ProgramDebugLayout;
    var FREE_RECORD_HEADER_BYTES = RecordLayout.HEAP_HEADER_BYTES;
    /* Native execution consumes private contiguous suffixes of ordinary free
     * records. Region changes now happen inside the compiled allocator, so
     * they no longer re-enter the interpreter and do not need coarse 64 KiB
     * arenas. Retire very small holes until collection can coalesce them;
     * measurements after demo8 collection show that the 256-byte cutoff makes
     * essentially all reclaimed bytes available to native execution while
     * avoiding a long chain of 32--64-byte records. */
    var MIN_NATIVE_ALLOCATION_REGION_BYTES = 256 +
                                             FREE_RECORD_HEADER_BYTES;
    var NATIVE_ALLOCATION_REGION_FLAG = 2;
    var NUMBER_CONSTRUCTOR_INTRINSIC_ID = 41;
    var DATE_CONSTRUCTOR_INTRINSIC_ID = 42;
    var DATE_GET_TIME_INTRINSIC_ID = 43;
    var INTRINSIC_DECODE_URI_COMPONENT = NativeIntrinsics.DECODE_URI_COMPONENT;
    var INTRINSIC_DECODE_URI = NativeIntrinsics.DECODE_URI;
    var INTRINSIC_STRING_TO_LOWER_CASE = NativeIntrinsics.STRING_TO_LOWER_CASE;
    var INTRINSIC_BUFFER_IS_BUFFER = NativeIntrinsics.BUFFER_IS_BUFFER;
    var INTRINSIC_TYPED_ARRAY_SUBARRAY = NativeIntrinsics.TYPED_ARRAY_SUBARRAY;
    var INTRINSIC_ARRAY_IS_ARRAY = NativeIntrinsics.ARRAY_IS_ARRAY;
    var INTRINSIC_THROW_TYPE_ERROR = NativeIntrinsics.THROW_TYPE_ERROR;
    var INTRINSIC_OBJECT_IS_PROTOTYPE_OF = NativeIntrinsics.OBJECT_IS_PROTOTYPE_OF;
    var INTRINSIC_TRY_COPY_INT32_ARRAY = NativeIntrinsics.TRY_COPY_INT32_ARRAY;
    var FRAME_FLAG_FUNCTION_COMPILE = HeapRecords.FrameReturnModes.FUNCTION_COMPILE;
    var FRAME_FLAG_DIRECT_EVAL_COMPILE = HeapRecords.FrameReturnModes.DIRECT_EVAL_COMPILE;
    var BYTECODE_RETURN_RESUMED = 1;
    var CALL_OPERATION_CALL = 1;
    var CALL_DISCARD_RESULT = -1;
    var CALL_OPERATION_CONSTRUCT = 2;
    var INTRINSIC_FIRST_ERROR_CONSTRUCTOR = NativeIntrinsics.FIRST_ERROR_CONSTRUCTOR;
    var INTRINSIC_LAST_ERROR_CONSTRUCTOR = NativeIntrinsics.LAST_ERROR_CONSTRUCTOR;
    var INTRINSIC_OPCODE_COUNTER_WORD = NativeIntrinsics.OPCODE_COUNTER_WORD;
    var IEEE754_EXPONENT_SHIFT = Binary64.KernelConstants.IEEE754_EXPONENT_SHIFT;
    var IEEE754_EXPONENT_BIAS = Binary64.KernelConstants.IEEE754_EXPONENT_BIAS;
    var IEEE754_EXPONENT_VALUE_MASK = Binary64.KernelConstants.IEEE754_EXPONENT_VALUE_MASK;
    var IEEE754_FRACTION_BITS = Binary64.KernelConstants.IEEE754_FRACTION_BITS;
    var IEEE754_FRACTION_HIGH_MASK = Binary64.KernelConstants.IEEE754_FRACTION_HIGH_MASK;
    var IEEE754_SIGNIFICAND_HIGH_BIT = Binary64.KernelConstants.IEEE754_SIGNIFICAND_HIGH_BIT;
    var IEEE754_WORD_BITS = Binary64.KernelConstants.IEEE754_WORD_BITS;
    var RuntimeSupportLayout = {
        CHAR_AT_KEY: 0,
        CHAR_AT_FUNCTION: 1,
        EMPTY_STRING: 2,
        ASCII_STRING_BASE: 3,
        BUFFER_PROTOTYPE: 259,
        OBJECT_PROTOTYPE: 260,
        STRING_PROTOTYPE: 261,
        REGEXP_PROTOTYPE: 262,
        PROTOTYPE_KEY: 263,
        CONSTRUCTOR_KEY: 264,
        TYPE_UNDEFINED: 265,
        TYPE_OBJECT: 266,
        TYPE_BOOLEAN: 267,
        TYPE_NUMBER: 268,
        TYPE_STRING: 269,
        TYPE_FUNCTION: 270,
        REGEXP_CLASS_BASE: 271,
        FUNCTION_PROTOTYPE: 276,
        DATE_PROTOTYPE: 277,
        DATE_VALUE_KEY: 278,
        FUNCTION_PROGRAM_CACHE: 279,
        REGEXP_SOURCE_KEY: 280,
        REGEXP_GLOBAL_KEY: 281,
        REGEXP_IGNORE_CASE_KEY: 282,
        REGEXP_MULTILINE_KEY: 283,
        REGEXP_LAST_INDEX_KEY: 284,
        EMPTY_REGEXP_SOURCE: 285,
        ARGUMENTS_CALLEE_KEY: 286,
        ARGUMENTS_LENGTH_KEY: 287,
        NULL_STRING: 288,
        TRUE_STRING: 289,
        FALSE_STRING: 290,
        BUFFER_POINTER_KEY: 291,
        NUMBER_PROTOTYPE: 292,
        BOOLEAN_PROTOTYPE: 293,
        PRIMITIVE_VALUE_KEY: 294,
        ARRAY_BUFFER_PROTOTYPE: 295,
        TYPED_ARRAY_PROTOTYPE_BASE: 294,
        EVAL_COMPILER: 304,
        INDIRECT_EVAL_COMPILER: 305,
        VALUE_OF_KEY: 306,
        TO_STRING_KEY: 307,
        OBJECT_OBJECT_STRING: 308,
        BUFFER_KEY: 309,
        REFERENCE_ERROR_PROTOTYPE: 310,
        NAME_KEY: 311,
        MESSAGE_KEY: 312,
        REFERENCE_ERROR_NAME: 313,
        NOT_DEFINED_SUFFIX: 314,
        GLOBAL_DECLARATIONS_KEY: 315,
        TYPE_ERROR_PROTOTYPE: 316,
        TYPE_ERROR_NAME: 317,
        NOT_CALLABLE_MESSAGE: 318,
        URI_ERROR_PROTOTYPE: 319,
        URI_ERROR_NAME: 320,
        MALFORMED_URI_MESSAGE: 321,
        ERROR_CONSTRUCTOR_PROTOTYPE_BASE: 322,
        ERROR_CONSTRUCTOR_RECORD_STRIDE: 2,
        ERROR_CONSTRUCTOR_NAME_OFFSET: 1,
        COUNT: 322 + NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES.length * 2
    };
    var RUNTIME_SUPPORT_URI_ERROR_PROTOTYPE =
        RuntimeSupportLayout.URI_ERROR_PROTOTYPE;
    RuntimeSupportLayout.BYTECODE_LAYOUT = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.FUNCTION_COMPILER = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.EVAL_FILENAME = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.EVAL_DECLARATIONS_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.EVAL_FUNCTION_DECLARATIONS_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.ARRAY_PROTOTYPE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.STRICT_ARGUMENTS_THROWER = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.CALLER_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.ARGUMENTS_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.LEGACY_ARGUMENTS_PROPERTY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.LEGACY_CALLER_PROPERTY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.RESTRICTED_PROPERTY_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.NULL_PROPERTY_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.TO_OBJECT_NULL_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.GLOBAL_FUNCTION_DECLARATIONS_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.GLOBAL_DECLARATION_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.IMMUTABLE_BINDING_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.ARRAY_PUSH_GENERIC = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_ARRAY_PUSH_GENERIC = RuntimeSupportLayout.ARRAY_PUSH_GENERIC;
    RuntimeSupportLayout.ARRAY_SLICE_GENERIC = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_ARRAY_SLICE_GENERIC = RuntimeSupportLayout.ARRAY_SLICE_GENERIC;
    RuntimeSupportLayout.OBJECT_TAG_BASE = RuntimeSupportLayout.COUNT;
    RuntimeSupportLayout.COUNT += HeapRecords.ObjectClassNames.length;
    var RUNTIME_SUPPORT_OBJECT_TAG_BASE = RuntimeSupportLayout.OBJECT_TAG_BASE;
    RuntimeSupportLayout.JOIN_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.COMMA_STRING = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_JOIN_KEY = RuntimeSupportLayout.JOIN_KEY;
    var RUNTIME_SUPPORT_COMMA_STRING = RuntimeSupportLayout.COMMA_STRING;
    var INTRINSIC_ARRAY_TO_STRING = NativeIntrinsics.ARRAY_TO_STRING;
    var INTRINSIC_FUNCTION_BIND = NativeIntrinsics.FUNCTION_BIND;
    var INTRINSIC_MATH_TAN = NativeIntrinsics.MATH_TAN;
    var INTRINSIC_OBJECT_KEYS = NativeIntrinsics.OBJECT_KEYS;
    var INTRINSIC_PROGRAM_SET_BINDING_NAME = NativeIntrinsics.PROGRAM_SET_BINDING_NAME;
    var INTRINSIC_BOUND_FUNCTION = NativeIntrinsics.BOUND_FUNCTION;
    /* Bound function closure vectors contain target, this, then arguments. */
    var BOUND_FUNCTION_TARGET = NativeIntrinsics.BoundFunctionLayout.TARGET;
    var BOUND_FUNCTION_THIS = NativeIntrinsics.BoundFunctionLayout.THIS;
    var BOUND_FUNCTION_ARGUMENT_BASE = NativeIntrinsics.BoundFunctionLayout.ARGUMENT_BASE;
    RuntimeSupportLayout.BYTE_LENGTH_KEY = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.BYTE_OFFSET_KEY = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_BYTE_LENGTH_KEY = RuntimeSupportLayout.BYTE_LENGTH_KEY;
    var RUNTIME_SUPPORT_BYTE_OFFSET_KEY = RuntimeSupportLayout.BYTE_OFFSET_KEY;
    RuntimeSupportLayout.INTRINSIC_CALL_METADATA = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_INTRINSIC_CALL_METADATA =
        RuntimeSupportLayout.INTRINSIC_CALL_METADATA;
    RuntimeSupportLayout.DESCRIPTOR_KEYS_BASE = RuntimeSupportLayout.COUNT;
    RuntimeSupportLayout.COUNT += ObjectOperationKernels.descriptorFieldNames.length;
    RuntimeSupportLayout.WRITE_NO_SETTER_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.WRITE_NON_WRITABLE_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.WRITE_NOT_EXTENSIBLE_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.DELETE_NON_CONFIGURABLE_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.DATE_RECEIVER_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.PROTOTYPE_CHANGE_MESSAGE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.UINT8_CLAMPED_ARRAY_PROTOTYPE = RuntimeSupportLayout.COUNT++;
    RuntimeSupportLayout.PROPERTY_OPERATIONS = RuntimeSupportLayout.COUNT++;
    var RUNTIME_SUPPORT_DESCRIPTOR_KEYS_BASE = RuntimeSupportLayout.DESCRIPTOR_KEYS_BASE;
    var INTRINSIC_OBJECT_GET_OWN_PROPERTY_DESCRIPTOR = NativeIntrinsics.OBJECT_GET_OWN_PROPERTY_DESCRIPTOR;
    var INTRINSIC_GUEST_BUILTIN = NativeIntrinsics.GUEST_BUILTIN;
    var INTRINSIC_OBJECT_PREVENT_EXTENSIONS = NativeIntrinsics.OBJECT_PREVENT_EXTENSIONS;
    var INTRINSIC_OBJECT_IS_EXTENSIBLE = NativeIntrinsics.OBJECT_IS_EXTENSIBLE;
    var GUEST_BUILTIN_IMPLEMENTATION = NativeIntrinsics.GuestBuiltinLayout.IMPLEMENTATION;
    var STRING_PROPERTY_KEY_UNSUPPORTED = ObjectOperationKernels.constants.STRING_PROPERTY_KEY_UNSUPPORTED;
    var NUMERIC_PROPERTY_READ = 0;
    var NUMERIC_PROPERTY_WRITE = 1;
    var NATIVE_APPLY_FUNCTION_REGISTER = 0;
    var NATIVE_APPLY_RECEIVER_REGISTER = 1;
    var NATIVE_APPLY_ARGUMENT_BASE = 2;
    var RUNTIME_SUPPORT_FUNCTION_COMPILER = RuntimeSupportLayout.FUNCTION_COMPILER;
    var RUNTIME_SUPPORT_BYTECODE_LAYOUT = RuntimeSupportLayout.BYTECODE_LAYOUT;
    var RUNTIME_SUPPORT_URI_ERROR_NAME = RuntimeSupportLayout.URI_ERROR_NAME;
    var RUNTIME_SUPPORT_MALFORMED_URI_MESSAGE =
        RuntimeSupportLayout.MALFORMED_URI_MESSAGE;
    var URI_DECODE_MALFORMED = -1;
    var URI_PERCENT = 37;
    var INTRINSIC_RESULT_EXCEPTION_HANDLED = 6;
    var ERROR_CONSTRUCTOR_PROTOTYPE_BASE = RuntimeSupportLayout.ERROR_CONSTRUCTOR_PROTOTYPE_BASE;
    var ERROR_CONSTRUCTOR_RECORD_STRIDE = RuntimeSupportLayout.ERROR_CONSTRUCTOR_RECORD_STRIDE;
    var ERROR_CONSTRUCTOR_NAME_OFFSET = RuntimeSupportLayout.ERROR_CONSTRUCTOR_NAME_OFFSET;

    /* One diagnostic protocol for kernel bindings, profilers and inspectors.
     * Ranges encode runtime values; opcode bodies never invent numeric IDs. */
    var CallDiagnostics = {
        CALL_REJECT_NONE: 0,
        CALL_REJECT_ARGUMENT_LIST: 1,
        CALL_REJECT_ARGUMENT_REGISTER: 2,
        CALL_REJECT_HEAP_ENVIRONMENT: 3,
        CALL_REJECT_HEAP_SPACE: 4,
        CALL_REJECT_BUFFER_RECEIVER: 5,
        CALL_REJECT_BUFFER_ENCODING: 6,
        CALL_REJECT_BUFFER_DATA: 7,
        CALL_REJECT_BUFFER_ARGUMENT_DESCRIPTOR: 8,
        CALL_REJECT_BUFFER_ARGUMENT_VALUE: 9,
        CALL_REJECT_BUFFER_ARGUMENT_RECORD: 10,
        CALL_REJECT_BUFFER_ENCODING_NAME: 11,
        CALL_REJECT_INTRINSIC_RECEIVER: 12,
        CALL_REJECT_INTRINSIC_ARGUMENT: 13,
        CALL_REJECT_SNPRINTF_SERVICE: 14,
        CALL_REJECT_INTRINSIC_RESULT: 15,
        CALL_REJECT_PLATFORM_RECORD: 16,
        CALL_REJECT_INTRINSIC_FUNCTION_CELL: 17,
        CALL_REJECT_INTRINSIC_ARGUMENT_CELL: 18,
        CALL_REJECT_INTRINSIC_FUNCTION_RECORD: 19,
        CALL_REJECT_INTRINSIC_ID: 20,
        CALL_REJECT_INTRINSIC_CALL_FORM: 21,
        CALL_REJECT_INTRINSIC_ARGUMENT_ARRAY: 22,
        CALL_REJECT_INTRINSIC_ARGUMENT_COUNT: 23,
        CALL_REJECT_FROM_CHAR_CODE_UNCLASSIFIED: 24,
        CALL_REJECT_FROM_CHAR_CODE_INVALID_RESULT: 25,
        CALL_DIAGNOSTIC_FROM_CHAR_CODE_COMPLETE: 26,
        CALL_DIAGNOSTIC_INTRINSIC_BASE: 1000,
        CALL_DIAGNOSTIC_VALUE_TAG_BASE: 2000,
        CALL_DIAGNOSTIC_HEAP_TYPE_BASE: 3000,
        CALL_DIAGNOSTIC_ARITHMETIC_PAIR_BASE: 4000,
        CALL_DIAGNOSTIC_TAG_RADIX: 16,
        CALL_DIAGNOSTIC_ARGUMENT_DESCRIPTOR_TAG_BASE: 4700,
        CALL_DIAGNOSTIC_ARGUMENT_VALUE_TAG_BASE: 4800,
        CALL_DIAGNOSTIC_STRING_CONCATENATION_FAILED: 4900,
        CALL_DIAGNOSTIC_COMPARISON_PAIR_BASE: 5000,
        CALL_DIAGNOSTIC_VALUE_KIND_RADIX: 32,
        CALL_DIAGNOSTIC_REFERENCE_KIND_BASE: 16,
        CALL_DIAGNOSTIC_ARGUMENT_COUNT_BASE: 6000,
        CALL_DIAGNOSTIC_GC_INVALID_REFERENCE_BASE: 7000,
        CALL_DIAGNOSTIC_GC_TYPE_RADIX: 256,
        CALL_DIAGNOSTIC_PROPERTY_PAIR_BASE: 15000
    };

    /* One explicit lexical environment for the compiled function graph.
     * Selected modes are configuration arguments. No binding is inferred
     * from declarations inside a function body. */
    function nativeKernelBindings(profileOpcodes, recordConstants,
                                  operandPredecode) {
        var bindings = {
            WORD_BYTES: recordConstants.HEAP_WORD_BYTES,
            FIRST_OPERAND: 1,
            SECOND_OPERAND: 2,
            THIRD_OPERAND: 3,
            TWO_WORD_INSTRUCTION: 2,
            THREE_WORD_INSTRUCTION: 3,
            FOUR_WORD_INSTRUCTION: 4,
            FOURTH_OPERAND: 4,
            FIVE_WORD_INSTRUCTION: 5,
            VALUE_CELL_INT32: ValueCells.KernelConstants.VALUE_CELL_INT32,
            VALUE_TAG_UNDEFINED: ValueCells.Tags.UNDEFINED,
            VALUE_TAG_NULL: ValueCells.Tags.NULL,
            VALUE_TAG_FALSE: ValueCells.Tags.FALSE,
            VALUE_TAG_TRUE: ValueCells.Tags.TRUE,
            VALUE_TAG_INT32: ValueCells.Tags.INT32,
            VALUE_TAG_DOUBLE: ValueCells.Tags.DOUBLE,
            IEEE754_SIGN_BIT: 1 << (Binary64.KernelConstants.IEEE754_WORD_BITS - 1),
            MINIMUM_INT32: 1 << (Binary64.KernelConstants.IEEE754_WORD_BITS - 1),
            DATE_MILLISECONDS_PER_DAY: DateKernels.constants.DATE_MILLISECONDS_PER_DAY,
            DATE_MAXIMUM_DAYS: DateKernels.constants.DATE_MAXIMUM_DAYS,
            INVALID_PROGRAM_INTEGER: 1 << (Binary64.KernelConstants.IEEE754_WORD_BITS - 1),
            INVALID_PROGRAM_BOOLEAN: -1,
            MAX_SIGNED_INT32: ~(1 << (Binary64.KernelConstants.IEEE754_WORD_BITS - 1)),
            ASCII_DIGIT_ZERO: 48,
            ASCII_DIGIT_NINE: 57,
            ASCII_UPPER_A: 65,
            ASCII_UPPER_Z: 90,
            ASCII_BACKSLASH: 92,
            ASCII_UNDERSCORE: 95,
            ASCII_LOWER_A: 97,
            ASCII_LOWER_Z: 122,
            ASCII_UPPER_X: 88,
            ASCII_LOWER_X: 120,
            HEX_DIGIT_BITS: 4,
            IEEE754_QUIET_NAN_HIGH: 2146959360,
            POSITIVE_2147483648_HIGH: 1105199104,
            UINT32_LOW_UNUSED_MASK: 2097151,
            UINT32_MANTISSA_LOW_SHIFT: 21,
            UINT32_MANTISSA_HIGH_SHIFT: 11,
            PROGRAM_FLAG_USES_ARGUMENTS: HeapRecords.ProgramFlags.USES_ARGUMENTS,
            PROGRAM_FLAG_STRICT: HeapRecords.ProgramFlags.STRICT,
            PROGRAM_FLAG_EVAL_CODE: HeapRecords.ProgramFlags.EVAL_CODE,
            BUFFER_KIND_NATIVE: HeapRecords.BufferKinds.BUFFER,
            BUFFER_KIND_ARRAY_BUFFER: HeapRecords.BufferKinds.ARRAY_BUFFER,
            BUFFER_KIND_UINT8: HeapRecords.BufferKinds.UINT8,
            BUFFER_KIND_UINT16: HeapRecords.BufferKinds.UINT16,
            BUFFER_KIND_UINT32: HeapRecords.BufferKinds.UINT32,
            BUFFER_KIND_INT32: HeapRecords.BufferKinds.INT32,
            BUFFER_KIND_FLOAT32: HeapRecords.BufferKinds.FLOAT32,
            BUFFER_KIND_FLOAT64: HeapRecords.BufferKinds.FLOAT64,
            BUFFER_KIND_INT8: HeapRecords.BufferKinds.INT8,
            BUFFER_KIND_INT16: HeapRecords.BufferKinds.INT16,
            BUFFER_KIND_UINT8_CLAMPED: HeapRecords.BufferKinds.UINT8_CLAMPED,
            CLAMP_BYTE_MAX: HeapRecords.TypedArrayConstants.CLAMP_MAX,
            CLAMP_BYTE_MAX_HIGH: Binary64.encode(HeapRecords.TypedArrayConstants.CLAMP_MAX).high,
            CLAMP_HALF_HIGH: Binary64.encode(HeapRecords.TypedArrayConstants.CLAMP_HALF).high,
            RANDOM_SHIFT_LEFT_FIRST: 13,
            RANDOM_SHIFT_RIGHT: 17,
            RANDOM_SHIFT_LEFT_SECOND: 5,
            RANDOM_FALLBACK_SEED: 0x6d2b79f5,
            RANDOM_OUTPUT_SHIFT: 2,
            RANDOM_OUTPUT_SCALE: 1 << 30,
            PROPERTY_VALUE_REFERENCE: recordConstants.PROPERTY_VALUE + ValueCells.KernelConstants.VALUE_CELL_LOW,
            DEFAULT_PROPERTY_ATTRIBUTES: HeapRecords.Attributes.DEFAULT,
            PROPERTY_ATTRIBUTE_WRITABLE: HeapRecords.Attributes.WRITABLE,
            PROPERTY_ATTRIBUTE_ENUMERABLE: HeapRecords.Attributes.ENUMERABLE,
            PROPERTY_ATTRIBUTE_CONFIGURABLE: HeapRecords.Attributes.CONFIGURABLE,
            FRAME_FLAG_NATIVE_CALL: HeapRecords.FrameReturnModes.CALL,
            FRAME_FLAG_NATIVE_CONSTRUCT: HeapRecords.FrameReturnModes.CONSTRUCT,
            FRAME_FLAG_INDIRECT_EVAL_COMPILE: HeapRecords.FrameReturnModes.INDIRECT_EVAL_COMPILE,
            DIRECT_EVAL_SOURCE_ARGUMENT: 0,
            DIRECT_EVAL_FILENAME_ARGUMENT: 1,
            DIRECT_EVAL_STRICT_ARGUMENT: 2,
            DIRECT_EVAL_COMPILER_ARGUMENT_COUNT: 3,
            INDIRECT_EVAL_COMPILER_ARGUMENT_COUNT: 1,
            INTRINSIC_RESULT_COMPLETE: 1,
            /* Separate from handled/allocation (1/2) and public exits (1..4). */
            INTRINSIC_RESULT_FRAME_ENTERED: 5,
            EXIT_BUDGET: Exit.BUDGET,
            EXIT_RETURN: Exit.RETURN,
            EXIT_UNSUPPORTED: Exit.UNSUPPORTED,
            EXIT_ALLOCATION: Exit.ALLOCATION,
            PROPERTY_FOUND_SENTINEL: -1,
            INTRINSIC_FIRST_TYPED_ARRAY_CONSTRUCTOR: NativeIntrinsics.UINT8_ARRAY_CONSTRUCTOR,
            INTRINSIC_LAST_TYPED_ARRAY_CONSTRUCTOR: NativeIntrinsics.INT16_ARRAY_CONSTRUCTOR,
            ENABLE_NATIVE_REGEXP_TEST: 0,
            IEEE754_TWO_TO_30_HIGH: 1104150528,
            IEEE754_TWO_TO_52_HIGH: 1127219200,
            MINIMUM_NUMBER_RADIX: 2,
            MAXIMUM_NUMBER_RADIX: 36,
            IEEE754_NEGATIVE_ZERO_HIGH: 1 << (Binary64.KernelConstants.IEEE754_WORD_BITS - 1),
            MICROSECONDS_PER_SECOND: 1000000,
            MINIMUM_HEAP_GROWTH_BYTES: 16777216,
            MINIMUM_RECORD_BYTES: recordConstants.HEAP_HEADER_BYTES,
            NATIVE_ALLOCATION_REGION_FLAG: NATIVE_ALLOCATION_REGION_FLAG,
            FREE_RECORD_HEADER_BYTES: FREE_RECORD_HEADER_BYTES,
            PREFERRED_NATIVE_REGION_BYTES: PREFERRED_NATIVE_REGION_BYTES,
            NATIVE_LARGE_SPAN_RESERVE_SHIFT: NATIVE_LARGE_SPAN_RESERVE_SHIFT,
            NATIVE_INTERNAL_RESUME: NATIVE_INTERNAL_RESUME,
            NUMERIC_PROPERTY_READ: NUMERIC_PROPERTY_READ,
            NUMERIC_PROPERTY_WRITE: NUMERIC_PROPERTY_WRITE,
            GUEST_BUILTIN_IMPLEMENTATION: GUEST_BUILTIN_IMPLEMENTATION,
            BUFFER_BACKING_EXTERNAL_FLAG: BUFFER_BACKING_EXTERNAL_FLAG,
            LARGE_BUFFER_BYTES: LARGE_BUFFER_BYTES,
            BYTECODE_REGISTER_SCALE: operandPredecode ? 1 : BYTECODE_REGISTER_SCALE,
            BYTECODE_LAYOUT_WIDTH: BYTECODE_LAYOUT_WIDTH,
            BYTECODE_LAYOUT_REGISTER_MASK: BYTECODE_LAYOUT_REGISTER_MASK,
            BYTECODE_LAYOUT_STRIDE: BYTECODE_LAYOUT_STRIDE,
            BOUND_FUNCTION_TARGET: BOUND_FUNCTION_TARGET,
            BOUND_FUNCTION_THIS: BOUND_FUNCTION_THIS,
            BOUND_FUNCTION_ARGUMENT_BASE: BOUND_FUNCTION_ARGUMENT_BASE,
            NATIVE_APPLY_FUNCTION_REGISTER: NATIVE_APPLY_FUNCTION_REGISTER,
            NATIVE_APPLY_RECEIVER_REGISTER: NATIVE_APPLY_RECEIVER_REGISTER,
            NATIVE_APPLY_ARGUMENT_BASE: NATIVE_APPLY_ARGUMENT_BASE,
            OBJECT_CLASS_DATE_FLAG: HeapRecords.ObjectClassFlags.DATE,
            OBJECT_CLASS_ERROR_FLAG: HeapRecords.ObjectClassFlags.ERROR,
            OBJECT_CLASS_MATH_FLAG: HeapRecords.ObjectClassFlags.MATH,
            OBJECT_CLASS_JSON_FLAG: HeapRecords.ObjectClassFlags.JSON,
            OP_LAST: OP_LAST,
            PROFILE_OPCODES: profileOpcodes ? 1 : 0,
            ERROR_CONSTRUCTOR_PROTOTYPE_BASE: ERROR_CONSTRUCTOR_PROTOTYPE_BASE,
            ERROR_CONSTRUCTOR_RECORD_STRIDE: ERROR_CONSTRUCTOR_RECORD_STRIDE,
            ERROR_CONSTRUCTOR_NAME_OFFSET: ERROR_CONSTRUCTOR_NAME_OFFSET,
            URI_DECODE_MALFORMED: URI_DECODE_MALFORMED,
            URI_PERCENT: URI_PERCENT,
            INTRINSIC_RESULT_EXCEPTION_HANDLED: INTRINSIC_RESULT_EXCEPTION_HANDLED
        };
        bindings.CELL_INT32 = CELL_INT32;
        bindings.CELL_DOUBLE = CELL_DOUBLE;
        bindings.CELL_TRUE = CELL_TRUE;
        bindings.CELL_FALSE = CELL_FALSE;
        bindings.CELL_NULL = CELL_NULL;
        bindings.CELL_UNDEFINED = CELL_UNDEFINED;
        bindings.DECIMAL_RADIX = DECIMAL_RADIX;
        bindings.ASCII_MINUS = ASCII_MINUS;
        bindings.ASCII_ZERO = ASCII_ZERO;
        bindings.DEFINE_PROPERTY_REJECTED = DEFINE_PROPERTY_REJECTED;
        var name;
        /* Imported helpers must not inherit IDs from declarations in the
         * dispatch function. Bind each module's own integer IDs explicitly. */
        for (name in Bytecode) {
            if (Object.prototype.hasOwnProperty.call(Bytecode, name) &&
                    typeof Bytecode[name] === "number") {
                bindings["OP_" + name] = Bytecode[name];
            }
        }
        for (name in NativeIntrinsics) {
            if (Object.prototype.hasOwnProperty.call(NativeIntrinsics, name) &&
                    typeof NativeIntrinsics[name] === "number") {
                bindings["INTRINSIC_" + name] = NativeIntrinsics[name];
            }
        }
        var sharedTables = [recordConstants, ObjectOperationKernels.constants,
            Binary64.KernelConstants, NumberFormatKernels.KernelConstants,
            HeapRecords.ObjectClassConstants, CallDiagnostics];
        var tableIndex = 0;
        while (tableIndex < sharedTables.length) {
            var table = sharedTables[tableIndex++];
            for (name in table) {
                if (Object.prototype.hasOwnProperty.call(table, name)) {
                    bindings[name] = table[name];
                }
            }
        }
        for (name in RuntimeSupportLayout) {
            if (name !== "COUNT" && Object.prototype.hasOwnProperty.call(
                    RuntimeSupportLayout, name)) {
                bindings["RUNTIME_SUPPORT_" + name] =
                    RuntimeSupportLayout[name];
            }
        }
        bindings.STRING_SUPPORT_CHAR_AT_KEY =
            RuntimeSupportLayout.CHAR_AT_KEY;
        bindings.STRING_SUPPORT_CHAR_AT_FUNCTION =
            RuntimeSupportLayout.CHAR_AT_FUNCTION;
        bindings.STRING_SUPPORT_EMPTY = RuntimeSupportLayout.EMPTY_STRING;
        bindings.STRING_SUPPORT_ASCII_BASE =
            RuntimeSupportLayout.ASCII_STRING_BASE;
        bindings.FRAME_FLAG_FUNCTION_COMPILE = FRAME_FLAG_FUNCTION_COMPILE;
        bindings.FRAME_FLAG_DIRECT_EVAL_COMPILE = FRAME_FLAG_DIRECT_EVAL_COMPILE;
        bindings.BYTECODE_RETURN_RESUMED = BYTECODE_RETURN_RESUMED;
        bindings.CALL_OPERATION_CALL = CALL_OPERATION_CALL;
        bindings.CALL_DISCARD_RESULT = CALL_DISCARD_RESULT;
        bindings.CALL_OPERATION_CONSTRUCT = CALL_OPERATION_CONSTRUCT;
        return bindings;
    }

    function canonicalBytecodeWordKernel(heapBase, bytecode, index) {
        if ((recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_STORAGE_FLAG_MASK) === RecordLayout.BYTECODE_BACKED_FLAG) {
            return load32(heapBase + programBytecodeDataOffsetKernel(heapBase, bytecode) +
                index * RecordLayout.HEAP_WORD_BYTES);
        }
        if ((recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_COMPACT_FLAG) === 0) {
            return bytecodePayloadWord(heapBase, bytecode + BYTECODE_WORDS, index);
        }
        var byteIndex = index * RecordLayout.BYTECODE_PACKED_UNIT_BYTES;
        if ((recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_COMPACT8_FLAG) !== 0) {
            var small = bytecodePackedByte(heapBase, bytecode, index);
            if (small === RecordLayout.BYTECODE_PACKED8_MINUS_ONE) return -1;
            if (small !== RecordLayout.BYTECODE_PACKED8_WIDE) return small;
            return wideBytecodeOperandKernel(heapBase, bytecode, index);
        }
        var unit = bytecodePackedByte(heapBase, bytecode, byteIndex) |
            (bytecodePackedByte(heapBase, bytecode, byteIndex + 1) << 8);
        if (unit === RecordLayout.BYTECODE_PACKED_MINUS_ONE) return -1;
        if (unit !== RecordLayout.BYTECODE_PACKED_WIDE) return unit;
        return wideBytecodeOperandKernel(heapBase, bytecode, index);
    }

    function wideBytecodeOperandKernel(heapBase, bytecode, index) {
        var unitBytes = RecordLayout.BYTECODE_PACKED_UNIT_BYTES;
        if ((recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_COMPACT8_FLAG) !== 0) unitBytes = 1;
        var dataBytes = (bytecodeLength(heapBase, bytecode) * unitBytes +
            RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
        var firstWord = divideI32(dataBytes, RecordLayout.HEAP_WORD_BYTES);
        var low = 0;
        var high = recordFlags(heapBase, bytecode) >>> RecordLayout.BYTECODE_WIDE_COUNT_SHIFT;
        while (low < high) {
            var middle = (low + high) >>> 1;
            var word = firstWord + middle * RecordLayout.BYTECODE_WIDE_ENTRY_WORDS;
            var found = bytecodePayloadWord(heapBase, bytecode + BYTECODE_WORDS, word);
            if (found < index) low = middle + 1;
            else if (found > index) high = middle;
            else return bytecodePayloadWord(heapBase, bytecode + BYTECODE_WORDS, word + 1);
        }
        return 0;
    }

    /* One relative-offset execution view per canonical bytecode record. No
     * source parsing, host object, persistent cache or absolute heap address
     * participates. The record is published only after complete preparation. */
    function prepareExecutionBytecodeKernel(heapBase, state, bytecode, stringSupport) {
        var cached = bytecodeExecutionCache(heapBase, bytecode);
        if (cached !== 0) return cached;
        var layout = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RuntimeSupportLayout.BYTECODE_LAYOUT));
        var layoutLength = vectorLength(heapBase, layout);
        var opcodeLimit = divideI32(layoutLength, BYTECODE_LAYOUT_STRIDE);
        var length = bytecodeLength(heapBase, bytecode);
        var bytes = (BYTECODE_FIXED_BYTES + length * RecordLayout.HEAP_WORD_BYTES +
            RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
        var decoded = 0;
        if (bytes >= RecordLayout.LARGE_BUFFER_BYTES) {
            decoded = allocateBackedProgramDataKernel(heapBase, state,
                RecordLayout.HEAP_TYPE_BYTECODE, length, bytes);
            if (decoded === 0) return 0;
        } else {
            if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
            decoded = engineHeapBump(heapBase, state);
            setRecordType(heapBase, decoded, RecordLayout.HEAP_TYPE_BYTECODE);
            setRecordSize(heapBase, decoded, bytes);
            setRecordMark(heapBase, decoded, 0);
            setRecordFlags(heapBase, decoded, 0);
            setBytecodeLength(heapBase, decoded, length);
            setBytecodeExecutionCache(heapBase, decoded, 0);
            setEngineHeapBump(heapBase, state, decoded + bytes);
        }
        var decodedAddress = heapBase + programBytecodeDataOffsetKernel(heapBase, decoded);
        var pc = 0;
        while (pc < length) {
            var opcode = canonicalBytecodeWordKernel(heapBase, bytecode, pc);
            if (opcode < 0 || opcode >= opcodeLimit) return 0;
            var layoutIndex = opcode * BYTECODE_LAYOUT_STRIDE;
            if (layoutIndex < 0 || layoutIndex > layoutLength - BYTECODE_LAYOUT_STRIDE) return 0;
            var width = valueCellInt32(0, vectorCellAddress(heapBase,
                layout, layoutIndex + BYTECODE_LAYOUT_WIDTH));
            var mask = valueCellInt32(0, vectorCellAddress(heapBase,
                layout, layoutIndex + BYTECODE_LAYOUT_REGISTER_MASK));
            if (width <= 0 || width > length - pc) return 0;
            var operand = 0;
            while (operand < width) {
                var word = canonicalBytecodeWordKernel(heapBase, bytecode, pc + operand);
                if (BYTECODE_REGISTER_SCALE !== RecordLayout.VALUE_CELL_BYTES &&
                        (mask & (1 << operand)) !== 0) {
                    if (word < 0) return 0;
                    var offset = (word * RecordLayout.VALUE_CELL_BYTES) | 0;
                    if (offset < 0 || divideI32(offset, RecordLayout.VALUE_CELL_BYTES) !== word) return 0;
                    word = offset;
                }
                store32(decodedAddress + (pc + operand) * RecordLayout.HEAP_WORD_BYTES, word);
                operand = operand + 1;
            }
            pc = pc + width;
        }
        setBytecodeExecutionCache(heapBase, bytecode, decoded);
        return decoded;
    }

    function executionBytecodeAddressKernel(heapBase, state, program, stringSupport) {
        var bytecode = programBytecode(heapBase, program);
        if (BYTECODE_REGISTER_SCALE !== RecordLayout.VALUE_CELL_BYTES ||
                (recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_COMPACT_FLAG) !== 0) {
            var cached = bytecodeExecutionCache(heapBase, bytecode);
            if (cached === 0) {
                cached = prepareExecutionBytecodeKernel(heapBase, state, bytecode, stringSupport);
                if (cached === 0) return 0;
            }
            bytecode = cached;
        }
        return heapBase + programBytecodeDataOffsetKernel(heapBase, bytecode);
    }

    function bytecodePreparationExitKernel(heapBase, state, frame, instructions) {
        var pc = frameSavedPC(heapBase, frame);
        var bytecode = programBytecode(heapBase, frameProgram(heapBase, frame));
        var opcode = canonicalBytecodeWordKernel(heapBase, bytecode, pc);
        return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
    }

    /* Recognize a following conditional that reads this boolean result.
     * Operands here are the execution bytecode's encoded register operands,
     * not decoded register numbers. The producer has already published its
     * boolean value; consuming the branch must not discard that value. */
    function booleanBranchMatchesKernel(bytecodeAddress, codeLength,
            nextPC, resultOperand) {
        return nextPC + THREE_WORD_INSTRUCTION <= codeLength &&
            bytecodePayloadWord(0, bytecodeAddress, nextPC) === Bytecode.JUMP_IF_FALSE &&
            bytecodePayloadWord(0, bytecodeAddress, nextPC + FIRST_OPERAND) === resultOperand;
    }

    function restoreContextActiveFrameKernel(
            heapBase, context, candidateFrame) {
        var activeFrame = candidateFrame;
        while (activeFrame !== 0) {
            if (frameContext(heapBase, activeFrame) === context) {
                setContextActiveFrame(heapBase, context, activeFrame);
                return activeFrame;
            }
            activeFrame = frameCaller(heapBase, activeFrame);
        }
        setContextActiveFrame(heapBase, context, 0);
        return 0;
    }

    /* Semantic library frames own private lexical globals, not application
     * realms. Context-sensitive callbacks see the nearest application frame
     * without exposing or mutating the library's lexical environment. */
    function userExecutionContextKernel(heapBase, frame) {
        var fallback = frameContext(heapBase, frame);
        while (frame !== 0) {
            var context = frameContext(heapBase, frame);
            if ((contextFlags(heapBase, context) & RecordLayout.CONTEXT_IMPLEMENTATION_FLAG) === 0) return context;
            frame = frameCaller(heapBase, frame);
        }
        return fallback;
    }

    function returnFromBytecodeKernel(
            heapBase, state, frame, registerAddress, returnIndex, pc,
            instructions, stringSupport) {
        var nativeCallerFrame = frameCaller(heapBase, frame);
        var returnedContext = frameContext(heapBase, frame);
        var nativeFrameFlags = recordFlags(heapBase, frame);
        var returnInsideNativeEngine = 0;
        if (nativeCallerFrame !== 0) {
            if (nativeFrameFlags === FRAME_FLAG_NATIVE_CALL) {
                returnInsideNativeEngine = 1;
            } else if (nativeFrameFlags ===
                       FRAME_FLAG_NATIVE_CONSTRUCT) {
                returnInsideNativeEngine = 1;
            } else if (nativeFrameFlags ===
                       FRAME_FLAG_INDIRECT_EVAL_COMPILE) {
                returnInsideNativeEngine = 1;
            } else if (nativeFrameFlags === FRAME_FLAG_FUNCTION_COMPILE) {
                returnInsideNativeEngine = 1;
            } else if (nativeFrameFlags === FRAME_FLAG_DIRECT_EVAL_COMPILE) {
                returnInsideNativeEngine = 1;
            }
        }
        if (returnInsideNativeEngine === 1) {
            var nativeReturnSlot = frameReturnSlot(heapBase, frame);
            var nativeReturnSource = registerAddress +
                returnIndex * RecordLayout.VALUE_CELL_BYTES;
            var nativeReturnTarget = heapBase + nativeCallerFrame +
                RecordLayout.FRAME_REGISTERS + nativeReturnSlot * RecordLayout.VALUE_CELL_BYTES;
            var copyNativeReturn = 1;
            var resumeFrame = nativeCallerFrame;
            if (nativeReturnSlot < 0) copyNativeReturn = 0;
            if (nativeFrameFlags === FRAME_FLAG_DIRECT_EVAL_COMPILE ||
                    nativeFrameFlags === FRAME_FLAG_INDIRECT_EVAL_COMPILE) {
                /* The compiler result stays rooted in this frame until entry
                 * succeeds. Never replay eval by overwriting the caller's
                 * function register: it can alias an observable binding. */
                var direct = 0;
                if (nativeFrameFlags === FRAME_FLAG_DIRECT_EVAL_COMPILE) direct = 1;
                var directEvalEntered = enterCompiledEvalKernel(heapBase, state,
                    nativeCallerFrame, nativeReturnSource, nativeReturnSlot,
                    stringSupport, direct);
                if (directEvalEntered !== GlobalDeclarationResult.COMPLETED) {
                    if (directEvalEntered === GlobalDeclarationResult.REJECTED) {
                        return typeErrorAtInstructionKernel(heapBase, state, frame,
                            pc, Bytecode.RETURN, instructions, stringSupport,
                            RuntimeSupportLayout.GLOBAL_DECLARATION_MESSAGE);
                    }
                    return unsupportedDiagnosticExitKernel(heapBase, state,
                        frame, pc, Bytecode.RETURN, instructions);
                }
                resumeFrame = engineCurrentFrame(heapBase, state);
                copyNativeReturn = 0;
            }
            if (nativeFrameFlags === FRAME_FLAG_FUNCTION_COMPILE) {
                if (valueCellTag(0, nativeReturnSource) !== RecordLayout.VALUE_TAG_REFERENCE) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, Bytecode.RETURN, instructions);
                }
                var compiledFunction = valueCellReference(0, nativeReturnSource);
                if (recordType(heapBase, compiledFunction) !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    return unsupportedDiagnosticExitKernel(
                        heapBase, state, frame, pc, Bytecode.RETURN, instructions);
                }
                /* Function constructors resolve against the calling realm's
                 * global environment, never the compiler module's scope. */
                setFunctionHomeContext(heapBase, compiledFunction,
                    userExecutionContextKernel(heapBase, nativeCallerFrame));
            }
            if (nativeFrameFlags === FRAME_FLAG_NATIVE_CONSTRUCT) {
                copyNativeReturn = 0;
                if (valueCellTag(0, nativeReturnSource) ===
                    RecordLayout.VALUE_TAG_REFERENCE) {
                    var constructedReturnReference = valueCellReference(
                        0, nativeReturnSource);
                    var constructedReturnType = recordType(
                        heapBase, constructedReturnReference);
                    if (constructedReturnType === RecordLayout.HEAP_TYPE_OBJECT) {
                        copyNativeReturn = 1;
                    } else if (constructedReturnType === RecordLayout.HEAP_TYPE_ARRAY) {
                        copyNativeReturn = 1;
                    } else if (constructedReturnType ===
                               RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                        copyNativeReturn = 1;
                    } else if (constructedReturnType ===
                               RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                        copyNativeReturn = 1;
                    } else if (constructedReturnType === RecordLayout.HEAP_TYPE_REGEXP) {
                        copyNativeReturn = 1;
                    } else if (constructedReturnType ===
                               RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        copyNativeReturn = 1;
                    }
                }
            }
            if (copyNativeReturn === 1) {
                copyValueCell(nativeReturnTarget, nativeReturnSource);
            }
            var returnedNativeFrame = frame;
            var restoredReturnedContext = restoreContextActiveFrameKernel(
                heapBase, returnedContext, resumeFrame);
            setContextActiveFrame(
                heapBase, frameContext(heapBase, resumeFrame), resumeFrame);
            var nativeFreeFrame = engineFreeFrame(heapBase, state);
            setRecordType(
                heapBase, returnedNativeFrame, RecordLayout.HEAP_TYPE_FREE);
            setFrameProgram(
                heapBase, returnedNativeFrame, nativeFreeFrame);
            setEngineFreeFrame(
                heapBase, state, returnedNativeFrame);
            frame = resumeFrame;
            setEngineCurrentFrame(heapBase, state, frame);
        } else {
        setContextActiveFrame(heapBase, returnedContext, 0);
        setEngineExitReason(heapBase, state, EXIT_RETURN);
        setEnginePC(heapBase, state, pc);
        setEngineResult(heapBase, state,
            /* Engine state persists heap-relative references, never the
             * execution-local absolute register-bank address. */
            registerAddress - heapBase + returnIndex * RecordLayout.VALUE_CELL_BYTES);
        setEngineInstructions(heapBase, state, instructions + 1);
        setFramePC(heapBase, frame, pc);
        return EXIT_RETURN;
        }
        return BYTECODE_RETURN_RESUMED;
    }

    function callableDeclarationListKernel(heapBase, state, callable, stringSupport, keyIndex) {
        var key = valueCellReference(0, vectorCellAddress(heapBase, stringSupport, keyIndex));
        var entry = findOwnPropertyEntryKernel(heapBase, state, callable, key);
        if (entry === 0) return 0;
        var cell = ownPropertyEntryValueCellKernel(heapBase, callable, entry);
        if (valueCellTag(0, cell) !== VALUE_TAG_REFERENCE) return 0;
        var list = valueCellReference(0, cell);
        if (recordType(heapBase, list) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
        return arrayElements(heapBase, list);
    }

    /* Function and var declarations share lookup/allocation, but only a
     * function declaration reconfigures an existing configurable property.
     * No [[Get]] or [[Set]] may run while instantiating these bindings. */
    function instantiateGlobalDeclarationListKernel(heapBase, state, globalObject, names, functions) {
        var count = vectorLength(heapBase, names);
        var index = 0;
        while (index < count) {
            var cell = vectorCellAddress(heapBase, names, index);
            if (valueCellTag(0, cell) !== VALUE_TAG_REFERENCE) return GlobalDeclarationResult.UNSUPPORTED;
            var name = valueCellReference(0, cell);
            if (recordType(heapBase, name) !== RecordLayout.HEAP_TYPE_STRING) return GlobalDeclarationResult.UNSUPPORTED;
            var entry = findOwnPropertyEntryKernel(heapBase, state, globalObject, name);
            if (entry === 0) {
                if (objectIsExtensibleKernel(heapBase, globalObject) === 0) return GlobalDeclarationResult.REJECTED;
                entry = appendOwnPropertyEntryKernel(heapBase, state, globalObject, name, DEFAULT_PROPERTY_ATTRIBUTES);
                if (entry === 0) return GlobalDeclarationResult.RETRY_ALLOCATION;
            } else if (functions !== 0) {
                var attributes = ownPropertyEntryAttributesKernel(heapBase, globalObject, entry);
                if ((attributes & PROPERTY_ATTRIBUTE_CONFIGURABLE) !== 0) {
                    setOwnPropertyEntryAttributesKernel(heapBase, globalObject, entry, DEFAULT_PROPERTY_ATTRIBUTES);
                    setOwnPropertyEntrySetterKernel(heapBase, globalObject, entry, 0);
                    setValueCellUndefined(ownPropertyEntryValueCellKernel(heapBase, globalObject, entry));
                } else if ((attributes & (RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR |
                        PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_ENUMERABLE)) !==
                        (PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_ENUMERABLE)) {
                    return GlobalDeclarationResult.REJECTED;
                }
            }
            index++;
        }
        return GlobalDeclarationResult.COMPLETED;
    }

    function instantiateGlobalDeclarationsKernel(
            heapBase, state, callable, context, stringSupport) {
        var globalObject = contextGlobal(heapBase, context);
        var functions = callableDeclarationListKernel(heapBase, state, callable, stringSupport,
            RuntimeSupportLayout.GLOBAL_FUNCTION_DECLARATIONS_KEY);
        if (functions !== 0) {
            var result = instantiateGlobalDeclarationListKernel(heapBase, state, globalObject, functions, 1);
            if (result !== GlobalDeclarationResult.COMPLETED) return result;
        }
        var variables = callableDeclarationListKernel(heapBase, state, callable, stringSupport,
            RuntimeSupportLayout.GLOBAL_DECLARATIONS_KEY);
        if (variables === 0) return GlobalDeclarationResult.UNSUPPORTED;
        return instantiateGlobalDeclarationListKernel(heapBase, state, globalObject, variables, 0);
    }

    /* Sloppy direct eval adds declarations to the caller's variable
     * environment, passing through catch/with/name-only environments.
     * Each successful insertion is published before another allocation;
     * a collection/retry therefore repeats an idempotent declaration pass. */
    function instantiateDirectEvalDeclarationsKernel(heapBase, state,
            callable, environment, context, stringSupport) {
        var names = callableDeclarationListKernel(heapBase, state, callable,
            stringSupport, RuntimeSupportLayout.EVAL_DECLARATIONS_KEY);
        if (names === 0) return GlobalDeclarationResult.UNSUPPORTED;
        while (environment !== 0) {
            var owner = environmentProgram(heapBase, environment);
            /* Adopted scripts can have a zero-slot implementation frame.
             * That frame is not a function's variable environment. Strict
             * eval, however, owns even an empty declaration environment. */
            if (owner !== 0 && (programThisSlot(heapBase, owner) >= 0 ||
                    (programFlags(heapBase, owner) & PROGRAM_FLAG_EVAL_CODE) !== 0)) break;
            environment = environmentParent(heapBase, environment);
        }
        if (environment === 0) {
            var functions = callableDeclarationListKernel(heapBase, state, callable,
                stringSupport, RuntimeSupportLayout.EVAL_FUNCTION_DECLARATIONS_KEY);
            if (functions === 0) return GlobalDeclarationResult.UNSUPPORTED;
            var declaredFunctions = instantiateGlobalDeclarationListKernel(
                heapBase, state, contextGlobal(heapBase, context), functions, 1);
            if (declaredFunctions !== GlobalDeclarationResult.COMPLETED) return declaredFunctions;
            return instantiateGlobalDeclarationListKernel(heapBase, state,
                contextGlobal(heapBase, context), names, 0);
        }
        var count = vectorLength(heapBase, names);
        var index = 0;
        var bindings = environmentObjectKernel(heapBase, environment);
        while (index < count) {
            var nameCell = vectorCellAddress(heapBase, names, index);
            if (valueCellTag(0, nameCell) !== VALUE_TAG_REFERENCE) return GlobalDeclarationResult.UNSUPPORTED;
            var name = valueCellReference(0, nameCell);
            var slot = environmentNamedSlotCellKernel(heapBase, environment, name);
            if (slot === LEXICAL_LOOKUP_UNSUPPORTED) return GlobalDeclarationResult.UNSUPPORTED;
            if (slot === 0) {
                if (bindings === 0) {
                    var scratch = engineScratchLeftAddress(heapBase, state);
                    if (allocateObjectWithPrototypeKernel(heapBase, state, scratch, 0) === 0) {
                        return GlobalDeclarationResult.RETRY_ALLOCATION;
                    }
                    bindings = valueCellReference(0, scratch);
                    setEnvironmentScopeData(heapBase, environment, bindings);
                }
                var entry = findOwnPropertyEntryKernel(heapBase, state, bindings, name);
                if (entry === 0) {
                    entry = appendOwnPropertyEntryKernel(heapBase, state, bindings,
                        name, DEFAULT_PROPERTY_ATTRIBUTES);
                    if (entry === 0) return GlobalDeclarationResult.RETRY_ALLOCATION;
                }
            }
            index++;
        }
        return GlobalDeclarationResult.COMPLETED;
    }

    function enterCompiledEvalKernel(heapBase, state, caller, callableCell,
            destination, stringSupport, direct) {
        if (valueCellTag(0, callableCell) !== VALUE_TAG_REFERENCE) return GlobalDeclarationResult.UNSUPPORTED;
        var callable = valueCellReference(0, callableCell);
        if (recordType(heapBase, callable) !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
            return GlobalDeclarationResult.UNSUPPORTED;
        }
        /* Direct eval belongs to the actual caller, including a library's
         * private realm; only indirect eval selects the application realm. */
        var context = frameContext(heapBase, caller);
        var environment = frameEnvironment(heapBase, caller);
        if (direct === 0) {
            context = userExecutionContextKernel(heapBase, caller);
            environment = 0;
        }
        var strict = programFlags(heapBase, functionMetadata(heapBase, callable)) & PROGRAM_FLAG_STRICT;
        setFunctionHomeContext(heapBase, callable, context);
        setFunctionClosure(heapBase, callable, environment);
        if (direct === 0) {
            var globalsDeclared = instantiateGlobalDeclarationsKernel(heapBase,
                state, callable, context, stringSupport);
            if (globalsDeclared !== GlobalDeclarationResult.COMPLETED) return globalsDeclared;
        } else if (strict === 0) {
            var declared = instantiateDirectEvalDeclarationsKernel(heapBase, state,
                callable, environment, context, stringSupport);
            if (declared !== GlobalDeclarationResult.COMPLETED) return declared;
        }
        var callerCode = executionBytecodeAddressKernel(heapBase, state,
            frameProgram(heapBase, caller), stringSupport);
        if (callerCode === 0) return GlobalDeclarationResult.RETRY_ALLOCATION;
        var receiver = engineScratchLeftAddress(heapBase, state);
        setValueCellUndefined(receiver);
        var entered = bytecodeCallKernel(heapBase, state, caller, callableCell,
            0, CALL_OPERATION_CALL, destination, context, stringSupport,
            valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.ARRAY_PROTOTYPE)), callerCode,
            frameRegisterCellAddress(heapBase, caller, 0),
            frameSavedPC(heapBase, caller) - FIVE_WORD_INSTRUCTION,
            caller + FRAME_PC, receiver, FIVE_WORD_INSTRUCTION, 0, 0);
        if (entered === 0) return GlobalDeclarationResult.RETRY_ALLOCATION;
        if (direct !== 0 && strict === 0) {
            setFrameEnvironment(heapBase, engineCurrentFrame(heapBase, state), environment);
        }
        return GlobalDeclarationResult.COMPLETED;
    }

    function bytecodeCallKernel(
            heapBase, state, frame, callFunctionCell, callArgumentsCell,
            callOperation, callTargetIndex, currentContext, stringSupport,
            arrayPrototype, bytecodeAddress, registerAddress, pc, framePC,
            explicitReceiverCell, explicitCallerAdvance,
            explicitArgumentCell, explicitArgumentRegisters) {
        var bytecodeCallableCell = callFunctionCell;
        var bytecodeArgumentVector = 0;
        var bytecodeArgumentCount = 0;
        var bytecodeArgumentOffset = 0;
        var bytecodeArgumentsAreValues = 0;
        var bytecodeThisSource = 0;
        var bytecodeApplyForwarding = 0;
        var applyValuesArray = 0;
        if (load32(callFunctionCell) === RecordLayout.VALUE_TAG_REFERENCE) {
            var bytecodeCallable = load32(
                callFunctionCell + RecordLayout.VALUE_CELL_LOW);
            if (recordType(heapBase, bytecodeCallable) ===
                RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                var unforwardedCallable = bytecodeCallable;
                if (callOperation === CALL_OPERATION_CALL &&
                        nativeFunctionMetadata(heapBase, bytecodeCallable) === NativeIntrinsics.GUEST_BUILTIN) {
                    /* Accessors and other explicit call entries may arrive
                     * with the native-shaped wrapper, not just its bytecode
                     * implementation. Forward without changing the argument
                     * protocol, original receiver or instruction advance. */
                    var builtinImplementation = guestImplementationCellKernel(heapBase, bytecodeCallable);
                    if (builtinImplementation === 0 ||
                            valueCellTag(0, builtinImplementation) !== VALUE_TAG_REFERENCE) return 0;
                    bytecodeCallable = valueCellReference(0, builtinImplementation);
                    unforwardedCallable = bytecodeCallable;
                } else if (nativeFunctionMetadata(heapBase,
                    bytecodeCallable) ===
                    NativeIntrinsics.FUNCTION_APPLY) {
                    var applyForwardingValid = 1;
                    if (load32(callArgumentsCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                        applyForwardingValid = 0;
                    }
                    var applyArgumentRegisters = load32(
                        callArgumentsCell + RecordLayout.VALUE_CELL_LOW);
                    var applyArgumentRegisterVector = 0;
                    if (applyForwardingValid === 1) {
                        applyArgumentRegisterVector = argumentRegisterVectorKernel(
                            heapBase, state, applyArgumentRegisters);
                        if (applyArgumentRegisterVector === 0) return 0;
                        if (vectorLength(heapBase,
                            applyArgumentRegisterVector) < 2) {
                            applyForwardingValid = 0;
                        }
                    }
                    var applyThisRegister = 0;
                    var applyValuesRegister = 0;
                    if (applyForwardingValid === 1) {
                        applyThisRegister = integerVectorValue(
                            heapBase, applyArgumentRegisterVector, 0);
                        applyValuesRegister = integerVectorValue(
                            heapBase, applyArgumentRegisterVector, 1);
                        if (applyThisRegister < 0 || applyValuesRegister < 0) {
                            applyForwardingValid = 0;
                        }
                    }
                    var applyReceiverIndex = load32(
                        bytecodeAddress +
                        (pc + THIRD_OPERAND) * WORD_BYTES);
                    if (applyReceiverIndex < 0) {
                        applyForwardingValid = 0;
                    }
                    var applyValuesCell = 0;
                    if (applyForwardingValid === 1) {
                        bytecodeCallableCell = registerAddress +
                            applyReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
                        bytecodeThisSource = registerAddress +
                            applyThisRegister * RecordLayout.VALUE_CELL_BYTES;
                        applyValuesCell = registerAddress +
                            applyValuesRegister * RecordLayout.VALUE_CELL_BYTES;
                        if (load32(bytecodeCallableCell) !==
                            RecordLayout.VALUE_TAG_REFERENCE) {
                            applyForwardingValid = 0;
                        }
                        if (load32(applyValuesCell) !==
                            RecordLayout.VALUE_TAG_REFERENCE) {
                            applyForwardingValid = 0;
                        }
                    }
                    if (applyForwardingValid === 1) {
                        bytecodeCallable = load32(
                            bytecodeCallableCell + RecordLayout.VALUE_CELL_LOW);
                        applyValuesArray = load32(
                            applyValuesCell + RecordLayout.VALUE_CELL_LOW);
                        if (recordType(heapBase, bytecodeCallable) !==
                            RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                            applyForwardingValid = 0;
                        }
                        if (recordType(heapBase, applyValuesArray) !==
                            RecordLayout.HEAP_TYPE_ARRAY) {
                            applyForwardingValid = 0;
                        }
                    }
                    if (applyForwardingValid === 1) {
                        var applyLength = simpleApplyListLengthKernel(
                            heapBase, state, applyValuesArray, stringSupport);
                        if (applyLength < 0) applyForwardingValid = 0;
                    }
                    if (applyForwardingValid === 1) {
                        bytecodeArgumentVector = arrayElements(
                            heapBase, applyValuesArray);
                        bytecodeArgumentCount = applyLength;
                        bytecodeArgumentsAreValues = 1;
                        bytecodeApplyForwarding = 1;
                    }
                } else if (nativeFunctionMetadata(heapBase,
                    bytecodeCallable) === NativeIntrinsics.FUNCTION_CALL) {
                    var callForwardingValid = 1;
                    if (valueCellTag(0, callArgumentsCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                        callForwardingValid = 0;
                    }
                    var callArgumentRegisters = valueCellReference(
                        0, callArgumentsCell);
                    var callReceiverIndex = load32(
                        bytecodeAddress +
                        (pc + THIRD_OPERAND) * WORD_BYTES);
                    if (callReceiverIndex < 0) {
                        callForwardingValid = 0;
                    }
                    if (callForwardingValid === 1) {
                        bytecodeCallableCell =
                            registerAddress + callReceiverIndex *
                            RecordLayout.VALUE_CELL_BYTES;
                        if (valueCellTag(0, bytecodeCallableCell) !==
                            RecordLayout.VALUE_TAG_REFERENCE) {
                            callForwardingValid = 0;
                        }
                    }
                    if (callForwardingValid === 1) {
                        bytecodeCallable = valueCellReference(
                            0, bytecodeCallableCell);
                        if (recordType(heapBase,
                            bytecodeCallable) !==
                            RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                            callForwardingValid = 0;
                        }
                    }
                    if (callForwardingValid === 1) {
                        bytecodeArgumentVector = argumentRegisterVectorKernel(
                            heapBase, state, callArgumentRegisters);
                        if (bytecodeArgumentVector === 0) return 0;
                        bytecodeArgumentCount = vectorLength(
                            heapBase, bytecodeArgumentVector);
                        if (bytecodeArgumentCount > 0) {
                            var callThisRegister = integerVectorValue(
                                heapBase, bytecodeArgumentVector, 0);
                            if (callThisRegister < 0) {
                                callForwardingValid = 0;
                            } else {
                                bytecodeThisSource =
                                    registerAddress + callThisRegister *
                                    RecordLayout.VALUE_CELL_BYTES;
                                bytecodeArgumentOffset = 1;
                                bytecodeArgumentCount =
                                    bytecodeArgumentCount - 1;
                            }
                        }
                        if (callForwardingValid === 1) {
                            bytecodeApplyForwarding = 1;
                        }
                    }
                }
                /* A declined apply/call forwarding case keeps that native
                 * operation intact. A guest-builtin wrapper instead keeps
                 * its unwrapped implementation and original operands. */
                if (bytecodeApplyForwarding === 0) bytecodeCallable = unforwardedCallable;
            }
            if (recordType(heapBase, bytecodeCallable) ===
                RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                if (explicitReceiverCell !== 0) {
                    bytecodeThisSource = explicitReceiverCell;
                    bytecodeArgumentsAreValues = 1;
                    if (explicitArgumentRegisters !== 0) {
                        bytecodeArgumentVector = explicitArgumentRegisters;
                        /* The tagged record identifies the source protocol:
                         * an ARRAY is a validated value list; a VALUE_VECTOR
                         * contains register descriptors from a bound call. */
                        if (recordType(heapBase, explicitArgumentRegisters) === RecordLayout.HEAP_TYPE_ARRAY) {
                            applyValuesArray = explicitArgumentRegisters;
                            bytecodeArgumentVector = arrayElements(heapBase, applyValuesArray);
                            bytecodeArgumentCount = arrayLength(heapBase, applyValuesArray);
                        } else {
                            bytecodeArgumentVector = argumentRegisterVectorKernel(
                                heapBase, state, explicitArgumentRegisters);
                            if (bytecodeArgumentVector === 0) return 0;
                            bytecodeArgumentCount = vectorLength(heapBase, bytecodeArgumentVector);
                            bytecodeArgumentsAreValues = 0;
                        }
                    } else if (explicitArgumentCell !== 0) {
                        bytecodeArgumentCount = 1;
                    } else bytecodeArgumentCount = 0;
                } else if (bytecodeApplyForwarding === 0) {
                    if (load32(callArgumentsCell) !==
                        RecordLayout.VALUE_TAG_REFERENCE) {
                        setEngineCallRejectReason(
                            heapBase, state, CALL_REJECT_ARGUMENT_LIST);
                        return 0;
                    }
                }
                var bytecodeArgumentRegisters = 0;
                if (explicitReceiverCell === 0) {
                    bytecodeArgumentRegisters = load32(
                        callArgumentsCell + RecordLayout.VALUE_CELL_LOW);
                }
                if (explicitReceiverCell === 0) {
                if (bytecodeApplyForwarding === 0) {
                        bytecodeArgumentVector = argumentRegisterVectorKernel(
                            heapBase, state, bytecodeArgumentRegisters);
                        if (bytecodeArgumentVector === 0) return 0;
                        bytecodeArgumentCount = vectorLength(
                            heapBase, bytecodeArgumentVector);
                }
                }
                var argumentMode = CallArgumentMode.REGISTERS;
                var argumentSource = bytecodeArgumentVector;
                if (bytecodeArgumentsAreValues !== 0) {
                    argumentMode = CallArgumentMode.VALUES;
                    if (applyValuesArray !== 0) {
                        argumentMode = CallArgumentMode.ARRAY;
                        argumentSource = applyValuesArray;
                    } else if (explicitArgumentCell !== 0) {
                        argumentMode = CallArgumentMode.SINGLE_CELL;
                        argumentSource = explicitArgumentCell;
                    }
                }
                var calleeProgram = functionMetadata(
                    heapBase, bytecodeCallable);
                if (prepareProgramActivationLayoutKernel(heapBase, state, calleeProgram) === 0) return 0;
                /* Program flags cannot change during call setup. Reuse the
                 * same read for receiver normalization and arguments layout. */
                var calleeProgramFlags = programFlags(heapBase, calleeProgram);
                var calleeStrictArguments = calleeProgramFlags & PROGRAM_FLAG_STRICT;
                var receiverToNormalize = bytecodeThisSource;
                var receiverNeedsBoxing = 0;
                if (callOperation !== CALL_OPERATION_CONSTRUCT) {
                    if (explicitReceiverCell !== 0) {
                        receiverToNormalize = explicitReceiverCell;
                    } else if (bytecodeApplyForwarding === 0) {
                        var normalizationReceiverIndex = load32(
                            bytecodeAddress +
                            (pc + THIRD_OPERAND) * WORD_BYTES);
                        if (normalizationReceiverIndex >= 0) {
                            receiverToNormalize = registerAddress +
                                normalizationReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
                        }
                    }
                    if (calleeStrictArguments === 0) {
                        if (receiverToNormalize !== 0) {
                            var receiverToNormalizeTag = valueCellTag(
                                0, receiverToNormalize);
                            if (receiverToNormalizeTag === VALUE_TAG_INT32) {
                                receiverNeedsBoxing = 1;
                            } else if (receiverToNormalizeTag ===
                                       VALUE_TAG_DOUBLE) {
                                receiverNeedsBoxing = 1;
                            } else if (receiverToNormalizeTag ===
                                       VALUE_TAG_TRUE) {
                                receiverNeedsBoxing = 1;
                            } else if (receiverToNormalizeTag ===
                                       VALUE_TAG_FALSE) {
                                receiverNeedsBoxing = 1;
                            } else if (receiverToNormalizeTag ===
                                       RecordLayout.VALUE_TAG_REFERENCE) {
                                if (recordType(heapBase, valueCellReference(
                                    0, receiverToNormalize)) ===
                                    RecordLayout.HEAP_TYPE_STRING) {
                                    receiverNeedsBoxing = 1;
                                }
                            }
                        }
                    }
                }
                var calleeBindingRegisters = programBindingRegisters(
                    heapBase, calleeProgram);
                var calleeNeedsArguments = 0;
                if ((calleeProgramFlags &
                     PROGRAM_FLAG_USES_ARGUMENTS) !== 0) {
                    calleeNeedsArguments = 1;
                }
                var calleeRegisterCount = programRegisterCount(
                    heapBase, calleeProgram);
                var calleeIncomingCount = bytecodeArgumentCount;
                if ((calleeProgramFlags & PROGRAM_FLAG_STRICT) !== 0) calleeIncomingCount = 0;
                var calleeInlineIncomingCount = calleeIncomingCount;
                if (calleeInlineIncomingCount !== 0 && argumentMode === CallArgumentMode.REGISTERS &&
                        registerAddress === frameRegisterCellAddress(heapBase, frame, 0)) {
                    argumentMode = CallArgumentMode.BORROWED_REGISTERS;
                    calleeInlineIncomingCount = 0;
                }
                var calleeFrameBytes = FRAME_FIXED_BYTES +
                    (calleeRegisterCount + calleeInlineIncomingCount) * RecordLayout.VALUE_CELL_BYTES;
                var calleeContext = functionHomeContext(heapBase, bytecodeCallable);
                if (calleeContext === 0) calleeContext = currentContext;
                var calleeFrameFlags = FRAME_FLAG_NATIVE_CALL;
                var callerAdvance = explicitCallerAdvance;
                if (callerAdvance === 0) callerAdvance = FIVE_WORD_INSTRUCTION;
                if (callOperation === CALL_OPERATION_CONSTRUCT) {
                    calleeFrameFlags = FRAME_FLAG_NATIVE_CONSTRUCT;
                }
                /* Reuse needs no allocation planning for register-backed
                 * ordinary calls without an arguments object or boxing.
                 * Both acquisition routes use the same entry semantics. */
                var calleeFrame = 0;
                var calleeEnvironment = functionClosure(heapBase, bytecodeCallable);
                var boxedReceiver = 0;
                var calleeArgumentsArray = 0;
                if (calleeBindingRegisters !== 0 && calleeNeedsArguments === 0 &&
                        receiverNeedsBoxing === 0 && callOperation === CALL_OPERATION_CALL) {
                    var cachedCallFrame = engineFreeFrame(heapBase, state);
                    if (cachedCallFrame > 0 && recordSize(heapBase, cachedCallFrame) >= calleeFrameBytes) {
                        setEngineFreeFrame(heapBase, state, frameProgram(heapBase, cachedCallFrame));
                        calleeFrame = cachedCallFrame;
                    }
                }
                /* Only the allocating route plans/commits auxiliary records.
                 * Both routes converge before frame-header initialization. */
                if (calleeFrame === 0) {
                    var calleeFrameReused = 0;
                    var constructedObject = 0;
                    var constructedPrototype = 0;
                    var boxedReceiverStorage = 0;
                    var boxedReceiverPrototype = 0;
                    var bytecodeAllocationEnd = engineHeapBump(heapBase, state);
                    if (receiverNeedsBoxing === 1) {
                        boxedReceiver = bytecodeAllocationEnd;
                        boxedReceiverStorage = boxedReceiver +
                            OBJECT_RECORD_BYTES;
                        bytecodeAllocationEnd = boxedReceiverStorage +
                            RecordLayout.PROPERTY_STORAGE_SINGLE_BYTES;
                        var boxedPrototypeIndex =
                            RuntimeSupportLayout.STRING_PROTOTYPE;
                        var boxedReceiverTag = valueCellTag(
                            0, receiverToNormalize);
                        if (boxedReceiverTag === VALUE_TAG_INT32) {
                            boxedPrototypeIndex =
                                RuntimeSupportLayout.NUMBER_PROTOTYPE;
                        } else if (boxedReceiverTag === VALUE_TAG_DOUBLE) {
                            boxedPrototypeIndex =
                                RuntimeSupportLayout.NUMBER_PROTOTYPE;
                        } else if (boxedReceiverTag === VALUE_TAG_TRUE) {
                            boxedPrototypeIndex =
                                RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
                        } else if (boxedReceiverTag === VALUE_TAG_FALSE) {
                            boxedPrototypeIndex =
                                RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
                        }
                        boxedReceiverPrototype = valueCellReference(
                            0, vectorCellAddress(heapBase, stringSupport,
                                boxedPrototypeIndex));
                    }
                    if (callOperation === CALL_OPERATION_CONSTRUCT) {
                        constructedObject = bytecodeAllocationEnd;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            OBJECT_RECORD_BYTES;
                        var defaultObjectPrototypeCell = heapBase +
                            stringSupport + RecordLayout.VECTOR_CELLS +
                            RuntimeSupportLayout.OBJECT_PROTOTYPE *
                            RecordLayout.VALUE_CELL_BYTES;
                        constructedPrototype = valueCellReference(
                            0, defaultObjectPrototypeCell);
                        var constructorPrototypeKeyCell = heapBase +
                            stringSupport + RecordLayout.VECTOR_CELLS +
                            RuntimeSupportLayout.PROTOTYPE_KEY * RecordLayout.VALUE_CELL_BYTES;
                        var constructorPrototypeKey = valueCellReference(
                            0, constructorPrototypeKeyCell);
                        var constructorProperty = objectPropertyHead(
                            heapBase, bytecodeCallable);
                        while (constructorProperty !== 0) {
                            if (propertyKey(heapBase,
                                constructorProperty) ===
                                constructorPrototypeKey) {
                                if (propertyValueTag(heapBase,
                                    constructorProperty) ===
                                    RecordLayout.VALUE_TAG_REFERENCE) {
                                    var candidateConstructedPrototype =
                                        propertyValueReference(heapBase,
                                            constructorProperty);
                                    var candidateConstructedType = recordType(
                                        heapBase,
                                        candidateConstructedPrototype);
                                    if (candidateConstructedType ===
                                        RecordLayout.HEAP_TYPE_OBJECT) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    } else if (candidateConstructedType ===
                                               RecordLayout.HEAP_TYPE_ARRAY) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    } else if (candidateConstructedType ===
                                               RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    } else if (candidateConstructedType ===
                                               RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    } else if (candidateConstructedType ===
                                               RecordLayout.HEAP_TYPE_REGEXP) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    } else if (candidateConstructedType ===
                                               RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                                        constructedPrototype =
                                            candidateConstructedPrototype;
                                    }
                                }
                                constructorProperty = 0;
                            } else {
                                constructorProperty = propertyNext(
                                    heapBase, constructorProperty);
                            }
                        }
                    }
                    var reusableFrame = engineFreeFrame(heapBase, state);
                    var reusableFramePrevious = 0;
                    while (reusableFrame > 0) {
                        var reusableFrameNext = frameProgram(
                            heapBase, reusableFrame);
                        if (recordSize(heapBase, reusableFrame) >=
                            calleeFrameBytes) {
                            calleeFrame = reusableFrame;
                            calleeFrameReused = 1;
                            if (reusableFramePrevious === 0) {
                                setEngineFreeFrame(
                                    heapBase, state, reusableFrameNext);
                            } else {
                                setFrameProgram(heapBase, reusableFramePrevious,
                                                reusableFrameNext);
                            }
                            reusableFrame = -1;
                        } else {
                            reusableFramePrevious = reusableFrame;
                            reusableFrame = reusableFrameNext;
                        }
                    }
                    if (calleeFrame === 0) {
                        calleeFrame = bytecodeAllocationEnd;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                                                calleeFrameBytes;
                    }
                    var calleeArgumentsVector = 0;
                    var calleeBindingCount = 0;
                    if (calleeBindingRegisters === 0) {
                        calleeBindingCount = programBindingCount(
                            heapBase, calleeProgram);
                        calleeEnvironment = bytecodeAllocationEnd;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            RecordLayout.ENVIRONMENT_FIXED_BYTES +
                            calleeBindingCount * RecordLayout.VALUE_CELL_BYTES;
                    }
                    if (calleeNeedsArguments === 1) {
                        calleeArgumentsArray = bytecodeAllocationEnd;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            ARRAY_RECORD_BYTES;
                        calleeArgumentsVector = bytecodeAllocationEnd;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            RecordLayout.VECTOR_CELLS + bytecodeArgumentCount *
                            RecordLayout.VALUE_CELL_BYTES;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            RecordLayout.PROPERTY_RECORD_BYTES;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                            RecordLayout.PROPERTY_RECORD_BYTES;
                        if (calleeStrictArguments !== 0) {
                            bytecodeAllocationEnd = bytecodeAllocationEnd + RecordLayout.PROPERTY_RECORD_BYTES;
                        }
                    }
                    var bytecodeAllocationStart =
                        engineHeapBump(heapBase, state);
                    var bytecodeAllocationBytes =
                        bytecodeAllocationEnd - bytecodeAllocationStart;
                    var bytecodeAllocationReserved = 1;
                    if (bytecodeAllocationBytes !== 0) {
                        bytecodeAllocationReserved = reserveNativeAllocationKernel(
                            heapBase, state, bytecodeAllocationBytes);
                    }
                    if (bytecodeAllocationReserved === 1) {
                        var bytecodeAllocationMove =
                            engineHeapBump(heapBase, state) -
                            bytecodeAllocationStart;
                        bytecodeAllocationEnd = bytecodeAllocationEnd +
                                                bytecodeAllocationMove;
                        if (callOperation === CALL_OPERATION_CONSTRUCT) {
                            constructedObject = constructedObject +
                                                bytecodeAllocationMove;
                        }
                        if (receiverNeedsBoxing === 1) {
                            boxedReceiver = boxedReceiver +
                                bytecodeAllocationMove;
                            boxedReceiverStorage = boxedReceiverStorage +
                                bytecodeAllocationMove;
                        }
                        if (calleeFrameReused === 0) {
                            calleeFrame = calleeFrame + bytecodeAllocationMove;
                        }
                        if (calleeBindingRegisters === 0) {
                            calleeEnvironment = calleeEnvironment +
                                                bytecodeAllocationMove;
                        }
                        if (calleeNeedsArguments === 1) {
                            calleeArgumentsArray = calleeArgumentsArray +
                                bytecodeAllocationMove;
                            calleeArgumentsVector = calleeArgumentsVector +
                                bytecodeAllocationMove;
                        }
                    } else {
                        /* Reservation may switch arenas before failing. Return
                         * the borrowed frame to its cache without publishing any
                         * of the call's proposed addresses. */
                        if (calleeFrameReused === 1) {
                            setFrameProgram(heapBase, calleeFrame,
                                engineFreeFrame(heapBase, state));
                            setEngineFreeFrame(heapBase, state, calleeFrame);
                        }
                        setEngineCallRejectReason(
                            heapBase, state, CALL_REJECT_HEAP_SPACE);
                        return 0;
                    }
                    if (receiverNeedsBoxing === 1) {
                        setRecordType(heapBase, boxedReceiver,
                                      RecordLayout.HEAP_TYPE_OBJECT);
                        setRecordSize(heapBase, boxedReceiver,
                                      OBJECT_RECORD_BYTES);
                        setRecordMark(heapBase, boxedReceiver, 0);
                        setRecordFlags(heapBase, boxedReceiver, ObjectClassFlags.PRIMITIVE_WRAPPER);
                        setObjectPrototype(heapBase, boxedReceiver,
                                           boxedReceiverPrototype);
                        initializeOwnPropertyStorageKernel(heapBase, boxedReceiver, boxedReceiverStorage, 1);
                        setObjectExtensible(heapBase, boxedReceiver, 1);
                        setObjectReserved(heapBase, boxedReceiver, 0);
                        initializeOwnDataEntryKernel(heapBase, boxedReceiver, 1,
                            vectorCellAddress(heapBase, stringSupport,
                                RuntimeSupportLayout.PRIMITIVE_VALUE_KEY), 0, 0);
                        copyValueCell(ownPropertyEntryValueCellKernel(
                            heapBase, boxedReceiver, 1), receiverToNormalize);
                    }
                    if (callOperation === CALL_OPERATION_CONSTRUCT) {
                        setRecordType(heapBase, constructedObject,
                                      RecordLayout.HEAP_TYPE_OBJECT);
                        setRecordSize(heapBase, constructedObject,
                                      OBJECT_RECORD_BYTES);
                        setRecordMark(heapBase, constructedObject, 0);
                        setRecordFlags(heapBase, constructedObject, 0);
                        setObjectPrototype(heapBase, constructedObject,
                                           constructedPrototype);
                        setObjectPropertyHead(heapBase,
                            constructedObject, 0);
                        setObjectExtensible(heapBase,
                            constructedObject, 1);
                        setObjectReserved(heapBase,
                            constructedObject, 0);
                        var constructedTarget = frameRegisterCellAddress(
                            heapBase, frame, callTargetIndex);
                        setValueCellReference(constructedTarget, constructedObject);
                    }
                    if (calleeBindingRegisters === 0) {
                        setRecordType(heapBase, calleeEnvironment,
                                      RecordLayout.HEAP_TYPE_ENVIRONMENT);
                        setRecordSize(heapBase, calleeEnvironment,
                            RecordLayout.ENVIRONMENT_FIXED_BYTES +
                            calleeBindingCount * RecordLayout.VALUE_CELL_BYTES);
                        setRecordMark(heapBase, calleeEnvironment, 0);
                        setRecordFlags(heapBase, calleeEnvironment, 0);
                        setEnvironmentParent(heapBase,
                            calleeEnvironment,
                            functionClosure(heapBase,
                                            bytecodeCallable));
                        setEnvironmentCount(heapBase,
                            calleeEnvironment, calleeBindingCount);
                        setEnvironmentProgram(heapBase,
                            calleeEnvironment, calleeProgram);
                        setEnvironmentReserved(heapBase,
                            calleeEnvironment, 0);
                        setEnvironmentArgumentMap(heapBase, calleeEnvironment, 0);
                        setEnvironmentPadding(heapBase, calleeEnvironment, 0);
                        var clearEnvironmentSlot = 0;
                        while (clearEnvironmentSlot <
                               calleeBindingCount) {
                            var clearEnvironmentCell = heapBase +
                                calleeEnvironment + RecordLayout.ENVIRONMENT_CELLS +
                                clearEnvironmentSlot * RecordLayout.VALUE_CELL_BYTES;
                            setValueCellUndefined(clearEnvironmentCell);
                            clearEnvironmentSlot =
                                clearEnvironmentSlot + 1;
                        }
                    }
                    if (calleeNeedsArguments === 1) {
                        setRecordType(heapBase, calleeArgumentsArray,
                                      RecordLayout.HEAP_TYPE_ARRAY);
                        setRecordSize(heapBase, calleeArgumentsArray,
                                      ARRAY_RECORD_BYTES);
                        setRecordMark(heapBase, calleeArgumentsArray, 0);
                        setRecordFlags(heapBase, calleeArgumentsArray, 0);
                        setArrayPrototype(heapBase,
                            calleeArgumentsArray,
                            valueCellReference(0, vectorCellAddress(
                                heapBase, stringSupport,
                                RuntimeSupportLayout.OBJECT_PROTOTYPE)));
                        setArrayPropertyHead(heapBase,
                            calleeArgumentsArray,
                            calleeArgumentsVector + RecordLayout.VECTOR_CELLS +
                            bytecodeArgumentCount * RecordLayout.VALUE_CELL_BYTES);
                        setArrayElements(heapBase, calleeArgumentsArray,
                                         calleeArgumentsVector);
                        setArrayLength(heapBase, calleeArgumentsArray, bytecodeArgumentCount);
                        setArrayHasIndexedDescriptors(heapBase, calleeArgumentsArray, 0);
                        if (bytecodeArgumentCount > 0) setArrayHasIndexedDescriptors(heapBase, calleeArgumentsArray, 1);
                        setArrayReserved(heapBase,
                                         calleeArgumentsArray,
                                         calleeEnvironment);
                        if (calleeStrictArguments !== 0) {
                            setArrayReserved(heapBase, calleeArgumentsArray,
                                RecordLayout.ARGUMENTS_UNMAPPED_ENVIRONMENT);
                        }
                        setRecordType(heapBase, calleeArgumentsVector,
                                      RecordLayout.HEAP_TYPE_VALUE_VECTOR);
                        setRecordSize(heapBase, calleeArgumentsVector,
                            RecordLayout.VECTOR_CELLS + bytecodeArgumentCount *
                            RecordLayout.VALUE_CELL_BYTES);
                        setRecordMark(heapBase, calleeArgumentsVector, 0);
                        setRecordFlags(heapBase,
                                       calleeArgumentsVector, 0);
                        setVectorLength(heapBase,
                                        calleeArgumentsVector,
                                        bytecodeArgumentCount);
                        setVectorCapacity(heapBase,
                                          calleeArgumentsVector,
                                          bytecodeArgumentCount);
                        var copyArgumentIndex = 0;
                        while (copyArgumentIndex <
                               bytecodeArgumentCount) {
                            var copiedArgumentSource = callArgumentSourceCellKernel(
                                heapBase, state, argumentSource, argumentMode,
                                bytecodeArgumentOffset, registerAddress, copyArgumentIndex);
                            var copiedArgumentTarget = heapBase +
                                calleeArgumentsVector + RecordLayout.VECTOR_CELLS +
                                copyArgumentIndex * RecordLayout.VALUE_CELL_BYTES;
                            copyValueCell(copiedArgumentTarget, copiedArgumentSource);
                            copyArgumentIndex = copyArgumentIndex + 1;
                        }
                        var calleeProperty = calleeArgumentsVector +
                            RecordLayout.VECTOR_CELLS + bytecodeArgumentCount *
                            RecordLayout.VALUE_CELL_BYTES;
                        var lengthProperty = calleeProperty +
                            RecordLayout.PROPERTY_RECORD_BYTES;
                        var initializedCalleeProperty =
                            initializeDataPropertyKernel(
                                heapBase, calleeProperty, lengthProperty,
                                vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.ARGUMENTS_CALLEE_KEY),
                                PROPERTY_ATTRIBUTE_WRITABLE |
                                    PROPERTY_ATTRIBUTE_CONFIGURABLE,
                                RecordLayout.VALUE_TAG_REFERENCE, bytecodeCallable);
                        var initializedLengthProperty =
                            initializeDataPropertyKernel(
                                heapBase, lengthProperty, 0,
                                vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY),
                                PROPERTY_ATTRIBUTE_WRITABLE |
                                    PROPERTY_ATTRIBUTE_CONFIGURABLE,
                                VALUE_TAG_INT32, 0);
                        setValueCellInt32(propertyValueCellAddress(
                            heapBase, lengthProperty), bytecodeArgumentCount);
                        if (calleeStrictArguments !== 0) {
                            var callerProperty = lengthProperty + RecordLayout.PROPERTY_RECORD_BYTES;
                            var argumentsThrower = valueCellReference(0,
                                vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.STRICT_ARGUMENTS_THROWER));
                            initializedCalleeProperty = initializeRestrictedPropertyKernel(
                                heapBase, calleeProperty, lengthProperty,
                                vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.ARGUMENTS_CALLEE_KEY), argumentsThrower);
                            initializedCalleeProperty = initializeRestrictedPropertyKernel(
                                heapBase, callerProperty, calleeProperty,
                                vectorCellAddress(heapBase, stringSupport,
                                    RuntimeSupportLayout.CALLER_KEY), argumentsThrower);
                            setArrayPropertyHead(heapBase, calleeArgumentsArray, callerProperty);
                        }
                    }
                    if (calleeFrameReused === 0) {
                        setRecordSize(
                            heapBase, calleeFrame, calleeFrameBytes);
                    }
                    setEngineHeapBump(heapBase, state, bytecodeAllocationEnd);
                    if (callOperation === CALL_OPERATION_CONSTRUCT) {
                        receiverToNormalize = frameRegisterCellAddress(heapBase, frame, callTargetIndex);
                    }
                }
                /* Header commit is common to reused and allocated frames.
                 * Value initialization consumes that header instead of
                 * marshalling its fields through another nineteen-argument
                 * interface. Publish the continuation only after values. */
                setRecordType(heapBase, calleeFrame, RecordLayout.HEAP_TYPE_FRAME);
                setRecordMark(heapBase, calleeFrame, 0);
                setRecordFlags(heapBase, calleeFrame, calleeFrameFlags);
                setFrameProgram(heapBase, calleeFrame, calleeProgram);
                setFrameEnvironment(heapBase, calleeFrame, calleeEnvironment);
                setFrameCaller(heapBase, calleeFrame, frame);
                setFramePC(heapBase, calleeFrame, 0);
                setFrameReturnSlot(heapBase, calleeFrame, callTargetIndex);
                setFrameRegisterCount(heapBase, calleeFrame, calleeRegisterCount);
                setFrameHandler(heapBase, calleeFrame, 0);
                setFrameContext(heapBase, calleeFrame, calleeContext);
                setFrameCallable(heapBase, calleeFrame, bytecodeCallable);
                setFrameIncomingCount(heapBase, calleeFrame, calleeIncomingCount);
                var borrowedIncoming = 0;
                if (argumentMode === CallArgumentMode.BORROWED_REGISTERS) borrowedIncoming = argumentSource;
                setFrameIncomingDescriptors(heapBase, calleeFrame, borrowedIncoming);
                setFrameIncomingOffset(heapBase, calleeFrame, bytecodeArgumentOffset);
                var continuationPC = pc + callerAdvance;
                return enterBytecodeFrameKernel(heapBase, state, calleeFrame,
                    argumentSource, argumentMode, bytecodeArgumentOffset, bytecodeArgumentCount,
                    registerAddress, receiverToNormalize, boxedReceiver, calleeArgumentsArray, continuationPC);
            }
        }
        return 0;
    }

    function activationBindingOffsetKernel(heapBase, bindings, slot) {
        if (slot < 0) return -1;
        if (bindings === 0) return RecordLayout.ENVIRONMENT_CELLS + slot * RecordLayout.VALUE_CELL_BYTES;
        return RecordLayout.FRAME_REGISTERS +
            integerVectorValue(heapBase, bindings, slot) * RecordLayout.VALUE_CELL_BYTES;
    }

    /* One entry operation for both a borrowed cached frame and a freshly
     * allocated frame. Sources are already validated and this phase cannot
     * allocate, call guest code or collect. Publish the active frame last. */
    function enterBytecodeFrameKernel(heapBase, state, frame, source,
            sourceMode, sourceOffset, argumentCount, callerRegisters,
            receiver, boxedReceiver, argumentsArray, continuationPC) {
        var program = frameProgram(heapBase, frame);
        var environment = frameEnvironment(heapBase, frame);
        var context = frameContext(heapBase, frame);
        var incomingCount = frameIncomingCount(heapBase, frame);
        var borrowedIncoming = frameIncomingDescriptors(heapBase, frame);
        var layout = programActivationLayout(heapBase, program);
        copyActivationRegistersKernel(heapBase, layout,
            frameRegisterCellAddress(heapBase, frame, 0));
        var incomingIndex = 0;
        while (incomingIndex < incomingCount && borrowedIncoming === 0) {
            copyValueCell(frameIncomingArgumentCellKernel(heapBase, frame, incomingIndex),
                callArgumentSourceCellKernel(heapBase, state, source, sourceMode,
                    sourceOffset, callerRegisters, incomingIndex));
            incomingIndex++;
        }
        var bindingBase = heapBase + frame;
        if (programBindingRegisters(heapBase, program) === 0) bindingBase = heapBase + environment;
        var parameters = activationParameterOffsets(heapBase, layout);
        var parameterCount = integerVectorLength(heapBase, parameters);
        var index = 0;
        while (index < parameterCount) {
            var target = bindingBase + integerVectorValue(heapBase, parameters, index);
            if (index < argumentCount) {
                var value = callArgumentSourceCellKernel(heapBase, state,
                    source, sourceMode, sourceOffset, callerRegisters, index);
                copyValueCell(target, value);
            } else setValueCellUndefined(target);
            index++;
        }
        var thisOffset = activationThisOffset(heapBase, layout);
        if (thisOffset >= 0) {
            if (argumentsArray !== 0) {
                setValueCellReference(bindingBase + activationArgumentsOffset(heapBase, layout), argumentsArray);
            }
            var thisTarget = bindingBase + thisOffset;
            var strict = programFlags(heapBase, program) & PROGRAM_FLAG_STRICT;
            if (boxedReceiver !== 0) setValueCellReference(thisTarget, boxedReceiver);
            else if (receiver === 0) {
                if (strict !== 0) setValueCellUndefined(thisTarget);
                else setValueCellReference(thisTarget, contextGlobal(heapBase, context));
            } else {
                var tag = valueCellTag(0, receiver);
                if (strict === 0 && (tag === VALUE_TAG_UNDEFINED || tag === VALUE_TAG_NULL)) {
                    setValueCellReference(thisTarget, contextGlobal(heapBase, context));
                } else copyValueCell(thisTarget, receiver);
            }
        }
        setFramePC(heapBase, frameCaller(heapBase, frame), continuationPC);
        setContextActiveFrame(heapBase, context, frame);
        setEngineCurrentFrame(heapBase, state, frame);
        return 1;
    }

    function frameIncomingArgumentCellKernel(heapBase, frame, index) {
        var descriptors = frameIncomingDescriptors(heapBase, frame);
        if (descriptors !== 0) {
            return frameRegisterCellAddress(heapBase, frameCaller(heapBase, frame),
                integerVectorValue(heapBase, descriptors,
                    index + frameIncomingOffset(heapBase, frame)));
        }
        return frameRegisterCellAddress(heapBase, frame,
            frameRegisterCount(heapBase, frame) + index);
    }

    function isLegacyArgumentsDescriptorKernel(heapBase, descriptor, stringSupport) {
        if (descriptor === legacyPropertyDescriptorAddress(heapBase, valueCellReference(0,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.LEGACY_ARGUMENTS_PROPERTY)))) return 1;
        return 0;
    }

    function findFunctionInvocationKernel(heapBase, frame, callable) {
        while (frame !== 0) {
            if (frameCallable(heapBase, frame) === callable) return frame;
            frame = frameCaller(heapBase, frame);
        }
        return 0;
    }

    function legacyFunctionInvocationKernel(heapBase, state, callable) {
        var invocation = findFunctionInvocationKernel(heapBase,
            engineCurrentFrame(heapBase, state), callable);
        var context = engineGCContextHead(heapBase, state);
        while (invocation === 0 && context !== 0) {
            invocation = findFunctionInvocationKernel(heapBase,
                contextActiveFrame(heapBase, context), callable);
            context = contextNext(heapBase, context);
        }
        return invocation;
    }

    function isLegacyCallerDescriptorKernel(heapBase, descriptor, stringSupport) {
        if (descriptor === legacyPropertyDescriptorAddress(heapBase, valueCellReference(0,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.LEGACY_CALLER_PROPERTY)))) return 1;
        return 0;
    }

    /* Eval programs and native implementation frames are not user callers.
     * Never expose a strict caller through a sloppy function's legacy field. */
    function legacyFunctionCallerKernel(heapBase, state, callable, target) {
        var invocation = legacyFunctionInvocationKernel(heapBase, state, callable);
        var frame = 0;
        if (invocation !== 0) frame = frameCaller(heapBase, invocation);
        while (frame !== 0) {
            var program = frameProgram(heapBase, frame);
            var caller = frameCallable(heapBase, frame);
            if (caller !== 0 && recordType(heapBase, caller) === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION &&
                    (programFlags(heapBase, program) & PROGRAM_FLAG_EVAL_CODE) === 0) {
                if ((programFlags(heapBase, program) & PROGRAM_FLAG_STRICT) !== 0) break;
                setValueCellReference(target, caller);
                return 1;
            }
            frame = frameCaller(heapBase, frame);
        }
        setValueCellNull(target);
        return 1;
    }

    /* Read-only compatibility data property. Original inputs belong to the
     * activation, not to mutable formals, mapped arguments or an apply array.
     * Each read creates an independent, unmapped Arguments snapshot. Reserve
     * the complete graph before construction; no collection occurs mid-copy. */
    function legacyFunctionArgumentsKernel(heapBase, state, callable, target, stringSupport) {
        var invocation = legacyFunctionInvocationKernel(heapBase, state, callable);
        if (invocation === 0) { setValueCellNull(target); return 1; }
        var count = frameIncomingCount(heapBase, invocation);
        var vectorBytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        var bytes = ARRAY_RECORD_BYTES + vectorBytes + 2 * RecordLayout.PROPERTY_RECORD_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var array = engineHeapBump(heapBase, state);
        var vector = array + ARRAY_RECORD_BYTES;
        var lengthProperty = vector + vectorBytes;
        var calleeProperty = lengthProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var initialized = initializeProgramVectorKernel(heapBase, vector, count, INVALID_PROGRAM_INTEGER);
        initializeArrayHeaderKernel(heapBase, array, vector, valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.OBJECT_PROTOTYPE)), count);
        setArrayReserved(heapBase, array, RecordLayout.ARGUMENTS_UNMAPPED_ENVIRONMENT);
        setArrayPropertyHead(heapBase, array, calleeProperty);
        var index = 0;
        while (index < count) {
            copyValueCell(vectorCellAddress(heapBase, vector, index),
                frameIncomingArgumentCellKernel(heapBase, invocation, index));
            index++;
        }
        initialized = initializeDataPropertyKernel(heapBase, lengthProperty, 0,
            vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY),
            PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_CONFIGURABLE, VALUE_TAG_INT32, count);
        initialized = initializeDataPropertyKernel(heapBase, calleeProperty, lengthProperty,
            vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_CALLEE_KEY),
            PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_CONFIGURABLE,
            RecordLayout.VALUE_TAG_REFERENCE, callable);
        setEngineHeapBump(heapBase, state, array + bytes);
        setValueCellReference(target, array);
        return 1;
    }

    /* [[BoundTargetFunction]], [[BoundThis]] and [[BoundArgs]] live together
     * in a GC-traced value vector referenced by the function closure field.
     * Unlike ordinary functions, bound functions have no prototype property. */
    function functionBindKernel(heapBase, state, target, receiver,
            argumentsVector, argumentCount, registers, stringSupport) {
        if (valueCellTag(0, receiver) !== RecordLayout.VALUE_TAG_REFERENCE) return 2;
        var callable = valueCellReference(0, receiver);
        var kind = recordType(heapBase, callable);
        if (kind !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION && kind !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return 2;
        var lengthKeyCell = vectorCellAddress(heapBase, stringSupport,
            RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY);
        var lengthKey = valueCellReference(0, lengthKeyCell);
        var owner = callable, entry = 0;
        while (owner !== 0 && entry === 0) {
            entry = findOwnPropertyEntryKernel(heapBase, state, owner, lengthKey);
            if (entry === 0) owner = objectPrototypeReferenceKernel(heapBase, owner);
        }
        var length = 0;
        if (entry !== 0) {
            if ((ownPropertyEntryAttributesKernel(heapBase, owner, entry) & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return 0;
            var lengthCell = ownPropertyEntryValueCellKernel(heapBase, owner, entry);
            if (valueCellTag(0, lengthCell) === VALUE_TAG_INT32) length = valueCellInt32(0, lengthCell);
            else if (valueCellTag(0, lengthCell) === VALUE_TAG_DOUBLE) return 0;
        }
        var boundCount = argumentCount - 1;
        if (boundCount < 0) boundCount = 0;
        length = length - boundCount;
        if (length < 0) length = 0;
        var closureBytes = VECTOR_FIXED_BYTES +
            (BOUND_FUNCTION_ARGUMENT_BASE + boundCount) * RecordLayout.VALUE_CELL_BYTES;
        var bytes = FUNCTION_RECORD_BYTES + closureBytes + 3 * RecordLayout.PROPERTY_RECORD_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var result = engineHeapBump(heapBase, state);
        var closure = result + FUNCTION_RECORD_BYTES;
        var lengthProperty = closure + closureBytes;
        var callerProperty = lengthProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var argumentsProperty = callerProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        initializeProgramVectorKernel(heapBase, closure,
            BOUND_FUNCTION_ARGUMENT_BASE + boundCount, 0);
        copyValueCell(vectorCellAddress(heapBase, closure, BOUND_FUNCTION_TARGET), receiver);
        var thisCell = vectorCellAddress(heapBase, closure, BOUND_FUNCTION_THIS);
        if (argumentCount === 0) setValueCellUndefined(thisCell);
        else copyValueCell(thisCell, programArgumentCellKernel(
            heapBase, argumentsVector, registers, 0));
        var index = 0;
        while (index < boundCount) {
            copyValueCell(vectorCellAddress(heapBase, closure,
                BOUND_FUNCTION_ARGUMENT_BASE + index), programArgumentCellKernel(
                    heapBase, argumentsVector, registers, index + 1));
            index = index + 1;
        }
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_NATIVE_FUNCTION);
        setRecordSize(heapBase, result, FUNCTION_RECORD_BYTES);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setObjectPrototype(heapBase, result, valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.FUNCTION_PROTOTYPE)));
        setObjectPropertyHead(heapBase, result, argumentsProperty);
        setFunctionClosure(heapBase, result, closure);
        setFunctionMetadata(heapBase, result, NativeIntrinsics.BOUND_FUNCTION);
        setFunctionHomeContext(heapBase, result, functionHomeContext(heapBase, callable));
        setFunctionGCNext(heapBase, result, 0);
        var initialized = initializeDataPropertyKernel(heapBase, lengthProperty,
            0, lengthKeyCell, 0, VALUE_TAG_INT32, length);
        var thrower = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RuntimeSupportLayout.STRICT_ARGUMENTS_THROWER));
        initialized = initializeRestrictedPropertyKernel(heapBase, callerProperty,
            lengthProperty, vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.CALLER_KEY), thrower);
        initialized = initializeRestrictedPropertyKernel(heapBase, argumentsProperty,
            callerProperty, vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.ARGUMENTS_KEY), thrower);
        setEngineHeapBump(heapBase, state, result + bytes);
        setValueCellReference(target, result);
        return 1;
    }

    /* Forward a bound call using ordinary argument descriptors. The original
     * caller owns the result/continuation; temporary vectors are copied into
     * a callee frame before the interpreter can collect. Construction ignores
     * bound this, as required by ES5.1, and uses the target's prototype. */
    function boundFunctionCallKernel(heapBase, state, frame, callable,
            argumentsVector, argumentCount, operation, targetIndex, context,
            stringSupport, arrayPrototype, bytecodeAddress, registers, pc,
            opcode, instructions, platformServices, explicitTarget) {
        var closure = functionClosure(heapBase, callable);
        if (closure === 0) return 0;
        var boundCount = vectorLength(heapBase, closure) - BOUND_FUNCTION_ARGUMENT_BASE;
        var count = boundCount + argumentCount;
        var valueBytes = VECTOR_FIXED_BYTES + (count + NATIVE_APPLY_ARGUMENT_BASE) * RecordLayout.VALUE_CELL_BYTES;
        var descriptorBytes = integerVectorRecordBytesKernel(count);
        if (reserveNativeAllocationKernel(heapBase, state, valueBytes + descriptorBytes) === 0) return 0;
        var values = engineHeapBump(heapBase, state), descriptors = values + valueBytes;
        initializeProgramVectorKernel(heapBase, values, count + NATIVE_APPLY_ARGUMENT_BASE, 0);
        initializeIntegerVectorKernel(heapBase, descriptors, count, 0);
        var functionCell = vectorCellAddress(heapBase, values, NATIVE_APPLY_FUNCTION_REGISTER);
        var thisCell = vectorCellAddress(heapBase, values, NATIVE_APPLY_RECEIVER_REGISTER);
        copyValueCell(functionCell, vectorCellAddress(heapBase, closure, BOUND_FUNCTION_TARGET));
        copyValueCell(thisCell, vectorCellAddress(heapBase, closure, BOUND_FUNCTION_THIS));
        var index = 0;
        while (index < count) {
            var source = 0;
            if (index < boundCount) source = vectorCellAddress(heapBase, closure,
                BOUND_FUNCTION_ARGUMENT_BASE + index);
            else source = programArgumentCellKernel(heapBase, argumentsVector,
                registers, index - boundCount);
            copyValueCell(vectorCellAddress(heapBase, values, index + NATIVE_APPLY_ARGUMENT_BASE), source);
            setIntegerVectorValue(heapBase, descriptors, index, index + NATIVE_APPLY_ARGUMENT_BASE);
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, descriptors + descriptorBytes);
        var descriptorCell = engineScratchLeftAddress(heapBase, state);
        setValueCellReference(descriptorCell, descriptors);
        var forwardedRegisters = vectorCellAddress(heapBase, values, 0);
        var advance = FIVE_WORD_INSTRUCTION;
        var entered = bytecodeCallKernel(heapBase, state, frame, functionCell,
            descriptorCell, operation, targetIndex, context, stringSupport,
            arrayPrototype, bytecodeAddress, forwardedRegisters, pc, pc,
            thisCell, advance, 0, descriptors);
        if (entered === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
        if (recordType(heapBase, valueCellReference(0, functionCell)) === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        var resultCell = explicitTarget;
        if (resultCell === 0) resultCell = valueCellAddress(0, registers, targetIndex);
        return intrinsicCallKernel(heapBase, state, frame, functionCell,
            descriptorCell, operation, targetIndex, context, stringSupport,
            arrayPrototype, bytecodeAddress, forwardedRegisters, pc, opcode,
            instructions, platformServices, NATIVE_APPLY_RECEIVER_REGISTER, resultCell);
    }

    /* Compiler arguments use the same temporary value/descriptor protocol
     * as bound calls. No JS host argument array crosses this boundary. */
    function compileEvalKernel(heapBase, state, frame, argumentsVector,
            registers, targetIndex, context, stringSupport, arrayPrototype,
            bytecodeAddress, pc, direct) {
        var compilerIndex = RuntimeSupportLayout.INDIRECT_EVAL_COMPILER;
        var count = INDIRECT_EVAL_COMPILER_ARGUMENT_COUNT;
        var compilerFrameFlag = FRAME_FLAG_INDIRECT_EVAL_COMPILE;
        if (direct !== 0) {
            compilerIndex = RuntimeSupportLayout.EVAL_COMPILER;
            count = DIRECT_EVAL_COMPILER_ARGUMENT_COUNT;
            compilerFrameFlag = FRAME_FLAG_DIRECT_EVAL_COMPILE;
        }
        var compiler = vectorCellAddress(heapBase, stringSupport,
            compilerIndex);
        if (valueCellTag(0, compiler) !== VALUE_TAG_REFERENCE) return 0;
        if (recordType(heapBase, valueCellReference(0, compiler)) !==
                RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        var valueCount = count + NATIVE_APPLY_ARGUMENT_BASE;
        var valueBytes = VECTOR_FIXED_BYTES + valueCount * RecordLayout.VALUE_CELL_BYTES;
        var descriptorBytes = integerVectorRecordBytesKernel(count);
        if (reserveNativeAllocationKernel(heapBase, state, valueBytes + descriptorBytes) === 0) return 0;
        var values = engineHeapBump(heapBase, state);
        var descriptors = values + valueBytes;
        initializeProgramVectorKernel(heapBase, values, valueCount, 0);
        initializeIntegerVectorKernel(heapBase, descriptors, count, 0);
        var receiver = vectorCellAddress(heapBase, values, NATIVE_APPLY_RECEIVER_REGISTER);
        setValueCellUndefined(receiver);
        copyValueCell(vectorCellAddress(heapBase, values,
            NATIVE_APPLY_ARGUMENT_BASE + DIRECT_EVAL_SOURCE_ARGUMENT),
            programArgumentCellKernel(heapBase, argumentsVector, registers, 0));
        if (direct !== 0) {
            copyValueCell(vectorCellAddress(heapBase, values,
                NATIVE_APPLY_ARGUMENT_BASE + DIRECT_EVAL_FILENAME_ARGUMENT),
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.EVAL_FILENAME));
            var strictCell = vectorCellAddress(heapBase, values,
                NATIVE_APPLY_ARGUMENT_BASE + DIRECT_EVAL_STRICT_ARGUMENT);
            if ((programFlags(heapBase, frameProgram(heapBase, frame)) & PROGRAM_FLAG_STRICT) !== 0) {
                setValueCellTrue(strictCell);
            } else setValueCellFalse(strictCell);
        }
        var index = 0;
        while (index < count) {
            setIntegerVectorValue(heapBase, descriptors, index,
                NATIVE_APPLY_ARGUMENT_BASE + index);
            index++;
        }
        setEngineHeapBump(heapBase, state, descriptors + descriptorBytes);
        var entered = bytecodeCallKernel(heapBase, state, frame, compiler, 0,
            CALL_OPERATION_CALL, targetIndex, context, stringSupport,
            arrayPrototype, bytecodeAddress, vectorCellAddress(heapBase, values, 0),
            pc, frame + FRAME_PC, receiver, FIVE_WORD_INSTRUCTION, 0, descriptors);
        if (entered === 1) {
            setRecordFlags(heapBase, engineCurrentFrame(heapBase, state),
                compilerFrameFlag);
        }
        return entered;
    }

    function emptyEvalSourceKernel(heapBase, source) {
        var length = stringLength(heapBase, source);
        var index = 0;
        while (index < length) {
            var code = stringCharacterCodeUnit(heapBase, source, index) & 65535;
            var trivia = 0;
            if (code === 9) trivia = 1;
            else if (code === 11) trivia = 1;
            else if (code === 12) trivia = 1;
            else if (code === 32) trivia = 1;
            else if (code === 160) trivia = 1;
            else if (code === 5760) trivia = 1;
            else if (code === 6158) trivia = 1;
            else if (code === 8239) trivia = 1;
            else if (code === 8287) trivia = 1;
            else if (code === 12288) trivia = 1;
            else if (code === 65279) trivia = 1;
            else if (code === 10) trivia = 1;
            else if (code === 13) trivia = 1;
            else if (code === 8232) trivia = 1;
            else if (code === 8233) trivia = 1;
            else if (code >= 8192) {
                if (code <= 8202) trivia = 1;
            }
            if (trivia === 1) {
                index = index + 1;
            } else if (code === 47) {
                if (index + 1 >= length) return 0;
                var commentKind = stringCharacterCodeUnit(
                    heapBase, source, index + 1) & 65535;
                if (commentKind === 47) {
                    index = index + 2;
                    var scanningLine = 1;
                    while (scanningLine === 1) {
                        if (index >= length) scanningLine = 0;
                        else {
                            code = stringCharacterCodeUnit(
                                heapBase, source, index) & 65535;
                            var lineEnd = 0;
                            if (code === 10) lineEnd = 1;
                            else if (code === 13) lineEnd = 1;
                            else if (code === 8232) lineEnd = 1;
                            else if (code === 8233) lineEnd = 1;
                            if (lineEnd === 1) scanningLine = 0;
                            else index = index + 1;
                        }
                    }
                } else if (commentKind === 42) {
                    index = index + 2;
                    var closed = 0;
                    while (closed === 0) {
                        if (index + 1 >= length) return 0;
                        else {
                            var closeFirst = stringCharacterCodeUnit(
                                heapBase, source, index) & 65535;
                            if (closeFirst === 42) {
                                var closeSecond = stringCharacterCodeUnit(
                                    heapBase, source, index + 1) & 65535;
                                if (closeSecond === 47) {
                                    index = index + 2;
                                    closed = 1;
                                } else index = index + 1;
                            } else {
                                index = index + 1;
                            }
                        }
                    }
                } else return 0;
            } else return 0;
        }
        return 1;
    }

    function evalIntrinsicKernel(
            heapBase, target, registerAddress, argumentsVector,
            argumentCount) {
        if (argumentCount === 0) {
            setValueCellUndefined(target);
            return 1;
        }
        var sourceCell = programArgumentCellKernel(heapBase,
            argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        var sourceTag = valueCellTag(0, sourceCell);
        if (sourceTag !== RecordLayout.VALUE_TAG_REFERENCE) {
            copyValueCell(target, sourceCell);
            return 1;
        }
        var source = valueCellReference(0, sourceCell);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) {
            copyValueCell(target, sourceCell);
            return 1;
        }
        var sourceIsEmpty = emptyEvalSourceKernel(heapBase, source);
        if (sourceIsEmpty === 0) return 2;
        setValueCellUndefined(target);
        return 1;
    }

    /* Normalize apply-to-native into the same register-descriptor protocol
     * as an ordinary call. Temporary values remain on the guest heap; the
     * result cell and caller frame stay those of the original instruction.
     * No collection/user code runs before dispatch copies any continuation's
     * arguments into its callee frame. Getter-bearing lists decline here. */
    /* A negative result means observable Get/ToUint32 work is required.
     * Both direct bytecode forwarding and intrinsic forwarding use this guard. */
    function simpleApplyListLengthKernel(heapBase, state, list, stringSupport) {
        var kind = recordType(heapBase, list);
        var length = 0;
        if (kind === RecordLayout.HEAP_TYPE_ARRAY) {
            length = arrayLength(heapBase, list);
            if (length < 0) return -1;
        } else if (kind === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            var elementKind = bufferViewKind(heapBase, list);
            if (elementKind !== BUFFER_KIND_NATIVE && typedArrayElementBytesKernel(elementKind) === 0) return -1;
            length = bufferViewLength(heapBase, list);
        } else return -1;
        var key = valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
            RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY));
        var entry = findOwnPropertyEntryKernel(heapBase, state, list, key);
        if (kind === RecordLayout.HEAP_TYPE_ARRAY &&
                arrayReserved(heapBase, list) !== 0 && entry === 0) return -1;
        if (entry !== 0) {
            if ((ownPropertyEntryAttributesKernel(heapBase, list, entry) &
                    RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return -1;
            var cell = ownPropertyEntryValueCellKernel(heapBase, list, entry);
            if (valueCellTag(0, cell) !== VALUE_TAG_INT32 ||
                    valueCellInt32(0, cell) !== length) return -1;
        }
        if (kind === RecordLayout.HEAP_TYPE_ARRAY) {
            var elements = arrayElements(heapBase, list);
            var index = 0;
            while (index < length) {
                var indexed = 0;
                if (arrayHasIndexedDescriptors(heapBase, list) !== 0) {
                    indexed = indexedOwnPropertyDescriptorKernel(heapBase, state, list, index);
                }
                if (indexed !== 0) {
                    if ((propertyDescriptorAttributes(0, indexed) &
                            RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return -1;
                } else {
                    if (index >= vectorLength(heapBase, elements)) return -1;
                    if (valueCellTag(0, vectorCellAddress(heapBase, elements, index)) === 0) return -1;
                }
                index++;
            }
        }
        return length;
    }

    function simpleApplyElementCellKernel(heapBase, state, list, index) {
        var mapped = argumentsMappedCellKernel(heapBase, list, index);
        if (mapped !== 0) return mapped;
        if (arrayHasIndexedDescriptors(heapBase, list) !== 0) {
            var entry = indexedOwnPropertyDescriptorKernel(heapBase, state, list, index);
            if (entry !== 0) return propertyDescriptorValueCell(0, entry);
        }
        return vectorCellAddress(heapBase, arrayElements(heapBase, list), index);
    }

    /* One source reader for parameters and observable arguments objects.
     * Values may come from caller registers, an explicit single cell, or a
     * validated array list (including mapped arguments and sparse data slots). */
    function callArgumentSourceCellKernel(heapBase, state, source, mode, offset, registers, index) {
        if ((mode & CallArgumentMode.KIND_MASK) === CallArgumentMode.REGISTERS) {
            return programArgumentCellKernel(heapBase, source, registers,
                index + offset);
        }
        if (mode === CallArgumentMode.ARRAY) return simpleApplyElementCellKernel(heapBase, state, source, index);
        if (mode === CallArgumentMode.SINGLE_CELL) return source;
        return vectorCellAddress(heapBase, source, index + offset);
    }

    function applyNativeIntrinsicKernel(heapBase, state, frame,
            argumentsVector, argumentCount, callTargetIndex, currentContext,
            stringSupport, arrayPrototype, bytecodeAddress, registerAddress,
            pc, opcode, instructions, platformServices, receiverIndex, targetCell,
            applyFunction) {
        var simple = 1;
        var functionCell = 0, functionType = 0;
        var thisCell = 0, list = 0, count = 0;
        if (receiverIndex < 0) simple = 0;
        else {
            functionCell = valueCellAddress(0, registerAddress, receiverIndex);
            if (valueCellTag(0, functionCell) !== RecordLayout.VALUE_TAG_REFERENCE) simple = 0;
            else {
                functionType = recordType(heapBase, valueCellReference(0, functionCell));
                if (functionType !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION &&
                        functionType !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) simple = 0;
            }
        }
        if (simple === 1 && argumentCount > 1) {
            var candidate = programArgumentCellKernel(heapBase, argumentsVector, registerAddress, 1);
            var candidateTag = valueCellTag(0, candidate);
            if (candidateTag !== VALUE_TAG_UNDEFINED && candidateTag !== VALUE_TAG_NULL) {
                if (candidateTag !== RecordLayout.VALUE_TAG_REFERENCE) simple = 0;
                else {
                    list = valueCellReference(0, candidate);
                    count = simpleApplyListLengthKernel(heapBase, state, list, stringSupport);
                    if (count < 0) simple = 0;
                }
            }
        }
        if (simple === 0) {
            if (enterGuestBuiltinKernel(heapBase, state, frame, applyFunction,
                    callTargetIndex, currentContext, stringSupport, arrayPrototype,
                    bytecodeAddress, registerAddress, pc, receiverIndex, argumentsVector) === 1) {
                return INTRINSIC_RESULT_FRAME_ENTERED;
            }
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        var typedKind = -1, typedPointer = 0, typedBytes = 0;
        if (argumentCount > 0) thisCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (list !== 0 && recordType(heapBase, list) === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            typedKind = bufferViewKind(heapBase, list);
            if (typedKind === BUFFER_KIND_NATIVE) typedKind = BUFFER_KIND_UINT8;
            typedBytes = typedArrayElementBytesKernel(typedKind);
            var typedBacking = bufferViewBacking(heapBase, list);
            typedPointer = bufferBackingPointer(heapBase, typedBacking);
            if (heapBase === 0) typedPointer = typedBacking + BUFFER_BACKING_DATA;
            typedPointer = typedPointer + bufferViewOffset(heapBase, list);
        }
        var index = 0;
        var maximumCount = divideI32(MAX_SIGNED_INT32 - 2 * VECTOR_FIXED_BYTES,
            2 * RecordLayout.VALUE_CELL_BYTES) - NATIVE_APPLY_ARGUMENT_BASE;
        if (count > maximumCount) return unsupportedDiagnosticExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        if (functionType === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION && typedKind < 0) {
            var directReceiver = thisCell;
            if (directReceiver === 0) {
                directReceiver = engineScratchRightAddress(heapBase, state);
                setValueCellUndefined(directReceiver);
            }
            /* Copy from the already-validated list straight into the callee.
             * No temporary value/descriptor vectors proportional to argc. */
            if (bytecodeCallKernel(heapBase, state, frame, functionCell, 0,
                    CALL_OPERATION_CALL, callTargetIndex, currentContext, stringSupport,
                    arrayPrototype, bytecodeAddress, registerAddress, pc, frame + FRAME_PC,
                    directReceiver, FIVE_WORD_INSTRUCTION, 0, list) === 1) {
                return INTRINSIC_RESULT_FRAME_ENTERED;
            }
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        var valueBytes = VECTOR_FIXED_BYTES + (count + NATIVE_APPLY_ARGUMENT_BASE) * RecordLayout.VALUE_CELL_BYTES;
        var descriptorBytes = integerVectorRecordBytesKernel(count);
        if (reserveNativeAllocationKernel(heapBase, state, valueBytes + descriptorBytes) === 0) {
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        var values = engineHeapBump(heapBase, state), descriptors = values + valueBytes;
        initializeProgramVectorKernel(heapBase, values, count + NATIVE_APPLY_ARGUMENT_BASE, 0);
        initializeIntegerVectorKernel(heapBase, descriptors, count, 0);
        copyValueCell(vectorCellAddress(heapBase, values, NATIVE_APPLY_FUNCTION_REGISTER), functionCell);
        var thisTarget = vectorCellAddress(heapBase, values, NATIVE_APPLY_RECEIVER_REGISTER);
        if (thisCell !== 0) copyValueCell(thisTarget, thisCell);
        else setValueCellUndefined(thisTarget);
        index = 0;
        while (index < count) {
            var destination = vectorCellAddress(heapBase, values, index + NATIVE_APPLY_ARGUMENT_BASE);
            if (typedKind >= 0) {
                var copied = readTypedArrayElementKernel(typedPointer + index * typedBytes, typedKind, destination);
            } else {
                var source = simpleApplyElementCellKernel(heapBase, state, list, index);
                copyValueCell(destination, source);
            }
            setIntegerVectorValue(heapBase, descriptors, index, index + NATIVE_APPLY_ARGUMENT_BASE);
            index++;
        }
        setEngineHeapBump(heapBase, state, descriptors + descriptorBytes);
        var descriptorCell = engineScratchLeftAddress(heapBase, state);
        setValueCellReference(descriptorCell, descriptors);
        var registers = vectorCellAddress(heapBase, values, 0);
        if (functionType === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
            var entered = bytecodeCallKernel(heapBase, state, frame,
                vectorCellAddress(heapBase, values, NATIVE_APPLY_FUNCTION_REGISTER), descriptorCell,
                CALL_OPERATION_CALL, callTargetIndex, currentContext, stringSupport, arrayPrototype,
                bytecodeAddress, registers, pc, frame + FRAME_PC,
                vectorCellAddress(heapBase, values, NATIVE_APPLY_RECEIVER_REGISTER),
                FIVE_WORD_INSTRUCTION, 0, descriptors);
            if (entered === 1) return INTRINSIC_RESULT_FRAME_ENTERED;
            return unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        return intrinsicCallKernel(heapBase, state, frame,
            vectorCellAddress(heapBase, values, NATIVE_APPLY_FUNCTION_REGISTER),
            descriptorCell, CALL_OPERATION_CALL, callTargetIndex, currentContext,
            stringSupport, arrayPrototype, bytecodeAddress, registers, pc, opcode,
            instructions, platformServices, NATIVE_APPLY_RECEIVER_REGISTER, targetCell);
    }

    function guestImplementationCellKernel(heapBase, callable) {
        var closure = functionClosure(heapBase, callable);
        if (closure === 0) return 0;
        return vectorCellAddress(heapBase, closure, GUEST_BUILTIN_IMPLEMENTATION);
    }

    function enterGuestBuiltinKernel(heapBase, state, frame, callable, targetIndex,
            currentContext, stringSupport, arrayPrototype, bytecodeAddress,
            registerAddress, pc, receiverIndex, argumentsVector) {
        var implementation = guestImplementationCellKernel(heapBase, callable);
        if (implementation === 0) return 0;
        var receiver = engineScratchRightAddress(heapBase, state);
        if (receiverIndex >= 0) receiver = valueCellAddress(0, registerAddress, receiverIndex);
        else setValueCellUndefined(receiver);
        return bytecodeCallKernel(heapBase, state, frame, implementation, 0,
            CALL_OPERATION_CALL, targetIndex, currentContext, stringSupport,
            arrayPrototype, bytecodeAddress, registerAddress, pc, frame + FRAME_PC,
            receiver, FIVE_WORD_INSTRUCTION, 0, argumentsVector);
    }

    /* Constructor algorithms share normal guest frames, but must know Call
     * versus Construct without inheriting an arbitrary public receiver. */
    function enterGuestConstructorKernel(heapBase, state, frame, callable, targetIndex,
            context, stringSupport, arrayPrototype, bytecodeAddress,
            registers, pc, operation, argumentsVector) {
        var implementation = guestImplementationCellKernel(heapBase, callable);
        if (implementation === 0) return 0;
        var mode = engineScratchRightAddress(heapBase, state);
        var advance = FIVE_WORD_INSTRUCTION;
        setValueCellFalse(mode);
        if (operation === CALL_OPERATION_CONSTRUCT) {
            setValueCellTrue(mode);
        }
        /* The legacy frame-PC-address argument is unused by the shared
         * call entry. Keep it empty, not another representation offset. */
        return bytecodeCallKernel(heapBase, state, frame, implementation, 0,
            CALL_OPERATION_CALL, targetIndex, context, stringSupport,
            arrayPrototype, bytecodeAddress, registers, pc, 0,
            mode, advance, 0, argumentsVector);
    }

    /* Named [[Put]] owns rejection, setter entry and data publication.
     * Both key forms arrive as cells; descriptor addresses stay transient
     * and are never retained over a callback or allocation retry. */
    function executeNamedPropertySetKernel(heapBase, state, frame, pc, opcode,
            instructions, setPropertyObjectCell, setPropertyKeyCell, setPropertySourceCell,
            stringSupport, arrayLengthKey, arrayPrototype, instructionWords) {
        var currentProgram = frameProgram(heapBase, frame);
        var currentContext = frameContext(heapBase, frame);
        var registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
        var framePC = frame + FRAME_PC;
        var bytecodeAddress = 0;
        var platformServices = enginePlatformServices(heapBase, state);
        var setPropertyOperandsValid = 1;
        if (propertyKeyNeedsConversionKernel(heapBase, setPropertyKeyCell) !== 0) {
            var setOperation = PropertyOperation.SET;
            if ((programFlags(heapBase, currentProgram) & PROGRAM_FLAG_STRICT) !== 0) setOperation = PropertyOperation.SET_STRICT;
            var setSource = setPropertySourceCell;
            if (enterPropertyOperationKernel(heapBase, state, frame, pc, setOperation,
                    setSource, setPropertyObjectCell, setPropertyKeyCell, setSource,
                    stringSupport, arrayPrototype) === 0) {
                return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            return resumeEnteredPropertyFrameKernel(heapBase, state, instructions);
        }
        if (load32(setPropertyObjectCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            setPropertyOperandsValid = 0;
        }
        if (setPropertyOperandsValid === 0) {
            return unsupportedExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        var setPropertyNamedKey = propertyNameReferenceKernel(
            heapBase, state, setPropertyKeyCell, stringSupport, platformServices);
        if (setPropertyNamedKey === 0) {
            return unsupportedExitKernel(heapBase, state, frame, pc,
                opcode, instructions);
        }
        var setPropertyObject = valueCellReference(0, setPropertyObjectCell);
        var setPropertyObjectType = recordType(heapBase, setPropertyObject);
        var sparseArrayIndex = -1;
        if (setPropertyObjectType === RecordLayout.HEAP_TYPE_ARRAY && arrayReserved(heapBase, setPropertyObject) === 0) {
            sparseArrayIndex = arrayIndexWordKernel(heapBase, setPropertyNamedKey);
        }
        if (stringVirtualPropertyKindKernel(heapBase, setPropertyObject,
                setPropertyNamedKey, stringSupport) !== 0) return rejectedPropertyWriteKernel(
            heapBase, state, frame, pc, opcode, instructions, stringSupport,
            instructionWords, PropertyWriteAction.NON_WRITABLE);
        /* Arguments objects share array storage but their length is
         * an ordinary property, not the virtual true-array length. */
        if (setPropertyObjectType === RecordLayout.HEAP_TYPE_ARRAY &&
                arrayReserved(heapBase, setPropertyObject) === 0 &&
                stringKeysEqualKernel(heapBase, setPropertyNamedKey,
                    arrayLengthKey) === 1) {
            if (arrayPropertyHead(heapBase, setPropertyObject) !== 0) {
                var assignedLengthEntry = findOwnPropertyEntryKernel(heapBase, state, setPropertyObject, arrayLengthKey);
                if (assignedLengthEntry !== 0 && (ownPropertyEntryAttributesKernel(heapBase,
                        setPropertyObject, assignedLengthEntry) & PROPERTY_ATTRIBUTE_WRITABLE) === 0) return rejectedPropertyWriteKernel(
                    heapBase, state, frame, pc, opcode, instructions, stringSupport,
                    instructionWords, PropertyWriteAction.NON_WRITABLE);
            }
            if (setArrayLengthKernel(heapBase, state, setPropertyObject,
                    setPropertySourceCell, arrayLengthKey) === 0) {
                var arrayLengthResult = defineArrayLengthDescriptorKernel(heapBase, state,
                    engineScratchLeftAddress(heapBase, state), setPropertyObjectCell,
                    setPropertyObject, arrayLengthKey, setPropertySourceCell, 0, 0, 0, 0, 0);
                if (arrayLengthResult === 1) return PropertyInstructionResult.COMPLETED;
                if (arrayLengthResult === DEFINE_PROPERTY_REJECTED) return rejectedPropertyWriteKernel(
                    heapBase, state, frame, pc, opcode, instructions, stringSupport,
                    instructionWords, PropertyWriteAction.NON_WRITABLE);
                return unsupportedExitKernel(heapBase, state, frame,
                    pc, opcode, instructions);
            }
            return PropertyInstructionResult.COMPLETED;
        }
        /* A string primitive's length is a non-writable own
         * property. Sloppy PutValue ignores the write; strict code
         * takes the exception path rather than mutating the string. */
        if (setPropertyObjectType === RecordLayout.HEAP_TYPE_STRING) {
            var stringLengthKeyCell = vectorCellAddress(heapBase,
                stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY);
            if (stringKeysEqualKernel(heapBase, setPropertyNamedKey,
                    valueCellReference(0, stringLengthKeyCell)) === 1) {
                if ((programFlags(heapBase, currentProgram) & PROGRAM_FLAG_STRICT) === 0) {
                    return PropertyInstructionResult.COMPLETED;
                }
            }
        }
        if (objectReferenceIsObjectKernel(heapBase, setPropertyObject) === 0) {
            return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        var setPropertyOwner = setPropertyObject;
        var setPropertyAccessorEntered = 0;
        var setPropertyRecord = 0;
        if (setPropertyObjectType === RecordLayout.HEAP_TYPE_OBJECT) {
            setPropertyRecord = findCachedOwnObjectPropertyKernel(heapBase, state, setPropertyObject, setPropertyNamedKey,
                RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
        } else setPropertyRecord = findOwnPropertyEntryKernel(heapBase, state, setPropertyObject, setPropertyNamedKey);
        if (setPropertyRecord === 0) {
            var inheritedSetObject = namedPrototypePropertyOwnerKernel(heapBase, state,
                objectPrototypeReferenceKernel(heapBase, setPropertyObject), setPropertyNamedKey);
            if (inheritedSetObject !== 0) {
                var inheritedSetEntry = findOwnPropertyEntryKernel(heapBase, state,
                    inheritedSetObject, setPropertyNamedKey);
                var inheritedSetAttributes = ownPropertyEntryAttributesKernel(
                    heapBase, inheritedSetObject, inheritedSetEntry);
                if ((inheritedSetAttributes & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0 ||
                        (inheritedSetAttributes & PROPERTY_ATTRIBUTE_WRITABLE) === 0) {
                    setPropertyRecord = inheritedSetEntry;
                    setPropertyOwner = inheritedSetObject;
                }
            }
        }
        if (setPropertyRecord === 0) {
            /* Rejection follows the guest strict/sloppy rule without
             * asking the embedding interpreter to perform the write. */
            if (sparseArrayIndex !== -1 &&
                    (sparseArrayIndex ^ IEEE754_SIGN_BIT) >= (arrayLength(heapBase, setPropertyObject) ^ IEEE754_SIGN_BIT)) {
                var sparseLengthEntry = findOwnPropertyEntryKernel(heapBase, state, setPropertyObject, arrayLengthKey);
                if (sparseLengthEntry !== 0 && (ownPropertyEntryAttributesKernel(heapBase,
                        setPropertyObject, sparseLengthEntry) & PROPERTY_ATTRIBUTE_WRITABLE) === 0) return rejectedPropertyWriteKernel(
                    heapBase, state, frame, pc, opcode, instructions, stringSupport,
                    instructionWords, PropertyWriteAction.NON_WRITABLE);
            }
            if (objectIsExtensibleKernel(heapBase, setPropertyObject) === 0) {
                    return rejectedPropertyWriteKernel(
                        heapBase, state, frame, pc, opcode,
                        instructions, stringSupport,
                        instructionWords, PropertyWriteAction.NOT_EXTENSIBLE);
            }
            setPropertyRecord = appendOwnPropertyEntryKernel(
                heapBase, state, setPropertyObject, setPropertyNamedKey,
                DEFAULT_PROPERTY_ATTRIBUTES);
            setPropertyOwner = setPropertyObject;
            if (setPropertyRecord === 0) {
                return unsupportedExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        }
        var setPropertyDescriptor = ownPropertyEntryDescriptorKernel(
            heapBase, setPropertyOwner, setPropertyRecord);
        var setPropertyAttributes = propertyDescriptorAttributes(0, setPropertyDescriptor);
        var setter = 0;
        if ((setPropertyAttributes & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
            setter = propertyDescriptorSetter(0, setPropertyDescriptor);
        }
        var setPropertyAction = ordinaryWriteActionKernel(setPropertyAttributes, setter);
        if (setPropertyAction === PropertyWriteAction.CALL_SETTER) {
            var intrinsicSetterResult = intrinsicPropertyAccessorKernel(heapBase, setter,
                engineScratchRightAddress(heapBase, state), setPropertyObjectCell,
                setPropertySourceCell, stringSupport);
            if (intrinsicSetterResult === 1) return PropertyInstructionResult.COMPLETED;
            if (intrinsicSetterResult === 0) return typeErrorAtInstructionKernel(
                heapBase, state, frame, pc, opcode, instructions, stringSupport,
                RuntimeSupportLayout.PROTOTYPE_CHANGE_MESSAGE);
            if (isRestrictedPropertyAccessorKernel(heapBase, setter) !== 0) {
                return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
                    instructions, stringSupport, RuntimeSupportLayout.RESTRICTED_PROPERTY_MESSAGE);
            }
            var setterCell = engineScratchLeftAddress(heapBase, state);
            setValueCellReference(setterCell, setter);
            var setterArgumentCell = setPropertySourceCell;
            setEngineCallRejectReason(heapBase, state, CALL_REJECT_NONE);
            setPropertyAccessorEntered = bytecodeCallKernel(
                heapBase, state, frame, setterCell, 0, CALL_OPERATION_CALL, CALL_DISCARD_RESULT,
                currentContext, stringSupport, arrayPrototype,
                bytecodeAddress, registerAddress, pc, framePC,
                setPropertyObjectCell, instructionWords,
                setterArgumentCell, 0);
            if (setPropertyAccessorEntered !== 1) {
                return unsupportedDiagnosticExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            }
        } else if (setPropertyAction !== PropertyWriteAction.WRITE_DATA) {
            return rejectedPropertyWriteKernel(
                heapBase, state, frame, pc, opcode, instructions,
                stringSupport, instructionWords, setPropertyAction);
        }
        if (setPropertyAccessorEntered === 1) return PropertyInstructionResult.FRAME_ENTERED;
            var setPropertyDestination = propertyDescriptorValueCell(0, setPropertyDescriptor);
            var setPropertySource = setPropertySourceCell;
            copyValueCell(setPropertyDestination, setPropertySource);
        if (sparseArrayIndex !== -1 &&
                (sparseArrayIndex ^ IEEE754_SIGN_BIT) >= (arrayLength(heapBase, setPropertyObject) ^ IEEE754_SIGN_BIT)) {
            setArrayLength(heapBase, setPropertyObject, sparseArrayIndex + 1);
        }
        return PropertyInstructionResult.COMPLETED;
    }

    /* A small, allocation-free own-data probe. The structural kernel inliner
     * can keep this common path in dispatch while prototypes, exotics and
     * accessors share the full operation below. The key is a verified name
     * constant. Actual own data entries are authoritative, including immutable
     * wrapper data; virtual properties without entries miss to the full path.
     * Computed keys enter only after conversion to the same string-name form.
     * It never invokes user code. */
    function tryOwnDataPropertyGetKernel(heapBase, state, receiver, keyCell, target) {
        if (valueCellTag(0, receiver) !== RecordLayout.VALUE_TAG_REFERENCE) return OwnDataProbeResult.NEEDS_FULL_LOOKUP;
        var object = valueCellReference(0, receiver);
        if (recordType(heapBase, object) !== RecordLayout.HEAP_TYPE_OBJECT) return OwnDataProbeResult.NEEDS_FULL_LOOKUP;
        var key = valueCellReference(0, keyCell);
        var entry = findCachedOwnObjectPropertyKernel(heapBase, state, object, key,
            RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
        if (entry === 0) return OwnDataProbeResult.OWN_ENTRY_ABSENT;
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, object, entry);
        if ((propertyDescriptorAttributes(0, descriptor) & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return OwnDataProbeResult.NEEDS_FULL_LOOKUP;
        copyValueCell(target, propertyDescriptorValueCell(0, descriptor));
        return OwnDataProbeResult.COMPLETED;
    }

    /* The write counterpart only accepts an existing writable own data
     * descriptor. Creation, inherited setters, rejection and exotic storage
     * always use the full [[Put]] path; callers verify a string key, whether
     * supplied by a constant operand or by a computed-name operand. */
    function tryOwnDataPropertySetKernel(heapBase, state, receiver, keyCell, source) {
        if (valueCellTag(0, receiver) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, receiver);
        if (recordType(heapBase, object) !== RecordLayout.HEAP_TYPE_OBJECT) return 0;
        var entry = findCachedOwnObjectPropertyKernel(heapBase, state, object, valueCellReference(0, keyCell),
            RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
        if (entry === 0) return 0;
        var descriptor = ownPropertyEntryDescriptorKernel(heapBase, object, entry);
        var attributes = propertyDescriptorAttributes(0, descriptor);
        if ((attributes & (RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR | PROPERTY_ATTRIBUTE_WRITABLE)) !==
                PROPERTY_ATTRIBUTE_WRITABLE) return 0;
        copyValueCell(propertyDescriptorValueCell(0, descriptor), source);
        return 1;
    }

    /* Named [[Get]] shared by constant and computed keys. Completed values
     * stay in the caller result cell; entered getters own normal traced frames.
     * Other returns retain the native exception/allocation/diagnostic protocol. */
    function executeNamedPropertyGetKernel(heapBase, state, frame, pc, opcode,
            instructions, propertyObjectCell, propertyKeyCell, propertyTargetCell,
            stringSupport, arrayLengthKey, arrayPrototype, ownProbe) {
        var currentContext = frameContext(heapBase, frame);
        var registerAddress = frameRegisterCellAddress(heapBase, frame, 0);
        var bytecodeAddress = 0;
        var propertyOperandsValid = 1;
        var propertyObjectTag = load32(propertyObjectCell);
        if (propertyObjectTag !== RecordLayout.VALUE_TAG_REFERENCE) {
            if (propertyObjectTag === VALUE_TAG_UNDEFINED ||
                    propertyObjectTag === VALUE_TAG_NULL) {
                return propertyAccessTypeErrorKernel(heapBase, state, frame,
                    pc, opcode, instructions, stringSupport);
            }
            if (propertyObjectTag !== VALUE_TAG_INT32) {
                if (propertyObjectTag !== VALUE_TAG_DOUBLE) {
                    if (propertyObjectTag !== VALUE_TAG_TRUE) {
                        if (propertyObjectTag !== VALUE_TAG_FALSE) {
                            propertyOperandsValid = 0;
                        }
                    }
                }
            }
        }
        if (load32(propertyKeyCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            propertyOperandsValid = 0;
        }
        if (propertyOperandsValid === 0) {
            return unsupportedExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        var propertyObject = load32(
            propertyObjectCell + RecordLayout.VALUE_CELL_LOW);
        if (propertyObjectTag !== RecordLayout.VALUE_TAG_REFERENCE) {
            var constantPrimitivePrototypeIndex =
                RuntimeSupportLayout.NUMBER_PROTOTYPE;
            if (propertyObjectTag === VALUE_TAG_TRUE) {
                constantPrimitivePrototypeIndex =
                    RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
            } else if (propertyObjectTag === VALUE_TAG_FALSE) {
                constantPrimitivePrototypeIndex =
                    RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
            }
            propertyObject = valueCellReference(0,
                vectorCellAddress(heapBase, stringSupport,
                    constantPrimitivePrototypeIndex));
        }
        var propertyConstantKey = load32(
            propertyKeyCell + RecordLayout.VALUE_CELL_LOW);
        var propertyRecord = 0;
        var propertyAccessorEntered = 0;
        var virtualPropertyObjectType = recordType(
            heapBase, propertyObject);
        var propertyReceiver = propertyObject;
        /* Keep the descriptor owner separately from the receiver.
         * Accessors use receiver as `this`; entry resolution uses
         * owner even after the prototype walk advances/finishes. */
        var propertyOwner = propertyReceiver;
        var propertyReceiverStorage = 0;
        var propertyCacheIndex = 0;
        if (virtualPropertyObjectType === RecordLayout.HEAP_TYPE_OBJECT &&
                ownProbe !== OwnDataProbeResult.OWN_ENTRY_ABSENT) {
            propertyCacheIndex =
                stringKeyHashKernel(heapBase, propertyConstantKey) &
                (RecordLayout.PROPERTY_CACHE_ENTRY_COUNT - 1);
            propertyReceiverStorage = objectPropertyHead(heapBase, propertyReceiver);
            propertyRecord = hintedOwnPropertyEntryKernel(heapBase, state,
                propertyCacheIndex, propertyReceiverStorage, propertyConstantKey);
            if (propertyRecord !== 0) {
                propertyObject = 0;
            }
        }
        if (propertyObject !== 0 && virtualPropertyObjectType === RecordLayout.HEAP_TYPE_OBJECT &&
                (recordFlags(heapBase, propertyObject) & ObjectClassFlags.PRIMITIVE_WRAPPER) !== 0) {
            var constantStringKind = stringVirtualPropertyKindKernel(heapBase, propertyObject,
                propertyConstantKey, stringSupport);
            if (constantStringKind !== 0) {
                if (stringVirtualPropertyValueKernel(heapBase, state,
                        propertyTargetCell,
                        propertyObject, propertyConstantKey, stringSupport, constantStringKind) === 0) return unsupportedExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
                propertyRecord = PROPERTY_FOUND_SENTINEL;
                propertyObject = 0;
            }
        }
        if (virtualPropertyObjectType === RecordLayout.HEAP_TYPE_ARRAY) {
            if (stringKeysEqualKernel(heapBase,
                    propertyConstantKey, arrayLengthKey) === 1) {
                if (arrayReserved(heapBase, propertyObject) === 0) {
                    var propertyArrayVector = arrayElements(
                        heapBase, propertyObject);
                    var propertyLengthTarget = propertyTargetCell;
                    unsignedWordCellKernel(propertyLengthTarget, arrayLength(heapBase, propertyObject));
                    propertyRecord = PROPERTY_FOUND_SENTINEL;
                    propertyObject = 0;
                }
            }
        } else if (virtualPropertyObjectType ===
                   RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            if (typedArrayMetadataGetKernel(heapBase,
                    propertyTargetCell,
                    propertyObject, propertyConstantKey, stringSupport) === 1) {
                propertyRecord = PROPERTY_FOUND_SENTINEL;
                propertyObject = 0;
            } else if (stringKeysEqualKernel(heapBase,
                    propertyConstantKey, arrayLengthKey) === 1) {
                var bufferLengthTarget = propertyTargetCell;
                setValueCellInt32(bufferLengthTarget, bufferViewLength(heapBase, propertyObject));
                propertyRecord = PROPERTY_FOUND_SENTINEL;
                propertyObject = 0;
            } else {
                var constantBufferKeyCell = vectorCellAddress(
                    heapBase, stringSupport,
                    RuntimeSupportLayout.BUFFER_KEY);
                var constantBufferKey = valueCellReference(
                    0, constantBufferKeyCell);
                if (stringKeysEqualKernel(heapBase,
                        propertyConstantKey,
                        constantBufferKey) === 1) {
                    var constantBufferKind = bufferViewKind(
                        heapBase, propertyObject);
                    if (constantBufferKind !== BUFFER_KIND_NATIVE) {
                    if (constantBufferKind !==
                            BUFFER_KIND_ARRAY_BUFFER) {
                        var constantBufferBacking =
                            bufferViewBacking(
                                heapBase, propertyObject);
                        var constantArrayBuffer =
                            bufferBackingMetadata(
                                heapBase, constantBufferBacking);
                        if (constantArrayBuffer !== 0) {
                            var constantBufferTarget =
                                propertyTargetCell;
                            setValueCellReference(
                                constantBufferTarget,
                                constantArrayBuffer);
                            propertyRecord =
                                PROPERTY_FOUND_SENTINEL;
                            propertyObject = 0;
                        }
                    }
                    }
                }
            }
        } else if (virtualPropertyObjectType === RecordLayout.HEAP_TYPE_STRING) {
            if (stringKeysEqualKernel(heapBase,
                    propertyConstantKey, arrayLengthKey) === 1) {
                var stringLengthTarget = propertyTargetCell;
                setValueCellInt32(stringLengthTarget, stringLength(heapBase, propertyObject));
                propertyRecord = PROPERTY_FOUND_SENTINEL;
                propertyObject = 0;
            } else {
                var constantStringPrototypeCell = heapBase +
                    stringSupport + RecordLayout.VECTOR_CELLS +
                    RuntimeSupportLayout.STRING_PROTOTYPE *
                    RecordLayout.VALUE_CELL_BYTES;
                propertyObject = load32(
                    constantStringPrototypeCell + RecordLayout.VALUE_CELL_LOW);
            }
        }
        /* A successful absence probe is valid until the next callback/GC.
         * None has run here. Wrapper virtual properties still had priority
         * above; only the already-searched ordinary own-entry list is skipped. */
        if (ownProbe === OwnDataProbeResult.OWN_ENTRY_ABSENT &&
                propertyObject === propertyReceiver) {
            propertyObject = objectPrototypeReferenceKernel(heapBase, propertyObject);
        }
        while (propertyObject !== 0) {
            if (objectReferenceIsObjectKernel(heapBase, propertyObject) === 0) {
                return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            if (propertyObject === propertyReceiver) {
                propertyRecord = findOwnPropertyEntryKernel(heapBase, state, propertyObject, propertyConstantKey);
            } else propertyRecord = findPrototypeOwnPropertyEntryKernel(heapBase, state,
                propertyObject, propertyConstantKey);
            if (propertyRecord !== 0) { propertyOwner = propertyObject; break; }
            if (recordType(heapBase, propertyObject) === RecordLayout.HEAP_TYPE_ARRAY) {
                if (arrayReserved(heapBase, propertyObject) === 0 &&
                        stringKeysEqualKernel(heapBase, propertyConstantKey, arrayLengthKey) === 1) {
                    unsignedWordCellKernel(propertyTargetCell, arrayLength(heapBase, propertyObject));
                    propertyRecord = PROPERTY_FOUND_SENTINEL;
                    break;
                }
                var indexedValue = namedArrayIndexCellKernel(heapBase, propertyObject, propertyConstantKey);
                if (indexedValue !== 0) {
                    copyValueCell(propertyTargetCell, indexedValue);
                    propertyRecord = PROPERTY_FOUND_SENTINEL;
                    break;
                }
            }
            propertyObject = objectPrototypeReferenceKernel(heapBase, propertyObject);
        }
        if (propertyRecord === 0) {
            /* Reaching the end of a supported prototype chain is a
             * successful [[Get]] whose value is undefined.  This is
             * independent of the receiver's concrete guest record
             * kind (Object, Array, function, RegExp, Buffer, or
             * boxed String); only an unrecognised record kind above
             * warrants a semantic exit. */
            var missingPropertyTarget = propertyTargetCell;
            setValueCellUndefined(missingPropertyTarget);
            propertyRecord = PROPERTY_FOUND_SENTINEL;
        }
        if (propertyRecord !== 0) {
            if (propertyRecord !== PROPERTY_FOUND_SENTINEL) {
                var resolvedPropertyDescriptor = ownPropertyEntryDescriptorKernel(
                    heapBase, propertyOwner, propertyRecord);
                if ((propertyDescriptorAttributes(0, resolvedPropertyDescriptor) &
                     RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
                    var getterCell = propertyDescriptorValueCell(0, resolvedPropertyDescriptor);
                    if (valueCellTag(0, getterCell) ===
                            VALUE_TAG_UNDEFINED) {
                        setValueCellUndefined(
                            propertyTargetCell);
                        propertyRecord = PROPERTY_FOUND_SENTINEL;
                    } else {
                        if (valueCellTag(0, getterCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                            var restrictedGetter = valueCellReference(0, getterCell);
                            var intrinsicGetterResult = intrinsicPropertyAccessorKernel(heapBase,
                                restrictedGetter, propertyTargetCell, propertyObjectCell, 0, stringSupport);
                            if (intrinsicGetterResult === 1) return PropertyInstructionResult.COMPLETED;
                            if (intrinsicGetterResult === 0) return typeErrorAtInstructionKernel(
                                heapBase, state, frame, pc, opcode, instructions, stringSupport,
                                RuntimeSupportLayout.TO_OBJECT_NULL_MESSAGE);
                            if (isRestrictedPropertyAccessorKernel(heapBase, restrictedGetter) !== 0) {
                                return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
                                    instructions, stringSupport, RuntimeSupportLayout.RESTRICTED_PROPERTY_MESSAGE);
                            }
                        }
                        propertyAccessorEntered = enterPropertyGetterKernel(
                            heapBase, state, frame, getterCell,
                            propertyTargetCell, currentContext,
                            stringSupport, arrayPrototype,
                            bytecodeAddress, registerAddress, pc,
                            propertyObjectCell, opcodeInstructionWidthKernel(heapBase, opcode, stringSupport));
                        if (propertyAccessorEntered !== 1) {
                            return unsupportedDiagnosticExitKernel(
                                heapBase, state, frame, pc, opcode,
                                instructions);
                        } else {
                            propertyRecord = PROPERTY_FOUND_SENTINEL;
                        }
                    }
                }
            }
        }
        if (propertyRecord === 0) {
            return unsupportedExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
        }
        if (propertyRecord !== PROPERTY_FOUND_SENTINEL) {
            var propertySource = propertyDescriptorValueCell(0, resolvedPropertyDescriptor);
            var propertyTarget = propertyTargetCell;
            if (isLegacyArgumentsDescriptorKernel(heapBase, resolvedPropertyDescriptor, stringSupport) !== 0) {
                if (legacyFunctionArgumentsKernel(heapBase, state, propertyOwner,
                        propertyTarget, stringSupport) === 0) return unsupportedExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
            } else if (isLegacyCallerDescriptorKernel(heapBase, resolvedPropertyDescriptor, stringSupport) !== 0) {
                legacyFunctionCallerKernel(heapBase, state, propertyOwner, propertyTarget);
            } else copyValueCell(propertyTarget, propertySource);
        }
        if (propertyAccessorEntered === 1) return PropertyInstructionResult.FRAME_ENTERED;
        return PropertyInstructionResult.COMPLETED;
    }

    function propertyKeyNeedsConversionKernel(heapBase, key) {
        if (valueCellTag(0, key) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        if (recordType(heapBase, valueCellReference(0, key)) === RecordLayout.HEAP_TYPE_STRING) return 0;
        return 1;
    }

    /* Opcode widths come from the same catalog as compiler/verifier layouts.
     * Named environment operations are three words, not property ops' four. */
    function opcodeInstructionWidthKernel(heapBase, opcode, stringSupport) {
        var layout = valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
            RuntimeSupportLayout.BYTECODE_LAYOUT));
        return valueCellInt32(0, vectorCellAddress(heapBase, layout,
            opcode * BYTECODE_LAYOUT_STRIDE + BYTECODE_LAYOUT_WIDTH));
    }

    function setNamedBindingKernel(heapBase, state, frame, pc, opcode, instructions,
            environment, nameCell, source, globalObject, stringSupport, lengthKey, arrayPrototype) {
        if (valueCellTag(0, nameCell) !== VALUE_TAG_REFERENCE) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        var name = valueCellReference(0, nameCell);
        if (recordType(heapBase, name) !== RecordLayout.HEAP_TYPE_STRING) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        var object = namedBindingObjectKernel(heapBase, state, environment, nameCell, stringSupport, 0);
        if (object === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        if (object === 0) {
            var cell = resolveNamedBindingCellKernel(heapBase, state, environment, name);
            if (cell === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
            if (cell !== 0) {
                if (immutableBindingCellKernel(heapBase, environment, cell) !== 0) {
                    if ((programFlags(heapBase, frameProgram(heapBase, frame)) & PROGRAM_FLAG_STRICT) !== 0) {
                        return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
                            instructions, stringSupport, RuntimeSupportLayout.IMMUTABLE_BINDING_MESSAGE);
                    }
                    return PropertyInstructionResult.COMPLETED;
                }
                copyValueCell(cell, source);
                return PropertyInstructionResult.COMPLETED;
            }
            object = globalObject;
            if ((programFlags(heapBase, frameProgram(heapBase, frame)) & PROGRAM_FLAG_STRICT) !== 0 &&
                    namedPropertyOwnerKernel(heapBase, state, object, name) === 0) {
                var errorCell = engineScratchLeftAddress(heapBase, state);
                if (raiseReferenceErrorKernel(heapBase, state, frame, errorCell, name, stringSupport) === 0) return unsupportedExitKernel(
                    heapBase, state, frame, pc, opcode, instructions);
                setEngineInstructions(heapBase, state, instructions + 1);
                setEngineExitReason(heapBase, state, NATIVE_INTERNAL_RESUME);
                return NATIVE_INTERNAL_RESUME;
            }
        }
        var receiver = engineScratchRightAddress(heapBase, state);
        setValueCellReference(receiver, object);
        return executeNamedPropertySetKernel(heapBase, state, frame, pc, opcode,
            instructions, receiver, nameCell, source, stringSupport, lengthKey, arrayPrototype,
            opcodeInstructionWidthKernel(heapBase, opcode, stringSupport));
    }

    function typeofNamedBindingKernel(heapBase, state, frame, pc, opcode, instructions,
            environment, nameCell, target, globalObject, stringSupport, arrayPrototype) {
        if (valueCellTag(0, nameCell) !== VALUE_TAG_REFERENCE) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        var name = valueCellReference(0, nameCell);
        if (recordType(heapBase, name) !== RecordLayout.HEAP_TYPE_STRING) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        var object = namedBindingObjectKernel(heapBase, state, environment, nameCell, stringSupport, 0);
        if (object === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        if (object === 0) {
            var cell = resolveNamedBindingCellKernel(heapBase, state, environment, name);
            if (cell === RecordLayout.LEXICAL_LOOKUP_UNSUPPORTED) return unsupportedExitKernel(
                heapBase, state, frame, pc, opcode, instructions);
            if (cell !== 0 || namedPropertyOwnerKernel(heapBase, state, globalObject, name) === 0) {
                var converted = typeofValueKernel(heapBase, target, cell, stringSupport);
                return PropertyInstructionResult.COMPLETED;
            }
            object = globalObject;
        }
        var receiver = engineScratchRightAddress(heapBase, state);
        setValueCellReference(receiver, object);
        if (enterPropertyOperationKernel(heapBase, state, frame, pc, PropertyOperation.TYPEOF,
                target, receiver, nameCell, 0, stringSupport, arrayPrototype) === 0) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        return PropertyInstructionResult.FRAME_ENTERED;
    }

    /* Cold property continuations use normal traced guest activations. Their
     * caller owns the operand cells until entry completes. Reservation never
     * collects inline: failure retries the untouched opcode after collection.
     * Temporary value/descriptor vectors are copied into the callee before
     * execution can suspend; no untraced host array or retry marker is used. */
    function enterPropertyOperationKernel(heapBase, state, frame, pc, operation,
            targetCell, first, second, third, stringSupport, arrayPrototype) {
        var code = executionBytecodeAddressKernel(heapBase, state, frameProgram(heapBase, frame), stringSupport);
        if (code === 0) return 0;
        var opcode = load32(code + pc * WORD_BYTES);
        var instructionWords = opcodeInstructionWidthKernel(heapBase, opcode, stringSupport);
        var support = stringSupport;
        var operationsCell = vectorCellAddress(heapBase, support, RuntimeSupportLayout.PROPERTY_OPERATIONS);
        if (valueCellTag(0, operationsCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var callable = vectorCellAddress(heapBase, valueCellReference(0, operationsCell), operation);
        var count = 1;
        if (second !== 0) count = count + 1;
        if (third !== 0) count = count + 1;
        var bytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        var descriptorBytes = integerVectorRecordBytesKernel(count);
        if (reserveNativeAllocationKernel(heapBase, state, bytes + descriptorBytes) === 0) return 0;
        var values = engineHeapBump(heapBase, state);
        var descriptors = values + bytes;
        initializeProgramVectorKernel(heapBase, values, count, 0);
        initializeIntegerVectorKernel(heapBase, descriptors, count, 0);
        copyValueCell(vectorCellAddress(heapBase, values, 0), first);
        if (second !== 0) copyValueCell(vectorCellAddress(heapBase, values, 1), second);
        if (third !== 0) copyValueCell(vectorCellAddress(heapBase, values, 2), third);
        var index = 0;
        while (index < count) {
            setIntegerVectorValue(heapBase, descriptors, index, index);
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, descriptors + descriptorBytes);
        var receiver = engineScratchRightAddress(heapBase, state);
        setValueCellUndefined(receiver);
        var context = frameContext(heapBase, frame);
        var targetIndex = divideI32(targetCell - frameRegisterCellAddress(heapBase, frame, 0),
            RecordLayout.VALUE_CELL_BYTES);
        return bytecodeCallKernel(heapBase, state, frame, callable, 0,
            CALL_OPERATION_CALL, targetIndex, context, stringSupport, arrayPrototype,
            0, vectorCellAddress(heapBase, values, 0), pc, frame + FRAME_PC,
            receiver, instructionWords, 0, descriptors);
    }

    function resumeEnteredPropertyFrameKernel(heapBase, state, instructions) {
        setEngineInstructions(heapBase, state, instructions + 1);
        setEngineExitReason(heapBase, state, NATIVE_INTERNAL_RESUME);
        return NATIVE_INTERNAL_RESUME;
    }

    /* All property forms preserve the original receiver and resume the
     * caller after its four-word Get. Callers handle an absent getter before
     * entry; a present getter creates a normal traced activation. */
    function enterPropertyGetterKernel(heapBase, state, frame, getter, targetCell,
            currentContext, stringSupport, arrayPrototype, bytecodeAddress,
            registers, pc, receiver, instructionWords) {
        setEngineCallRejectReason(heapBase, state, CALL_REJECT_NONE);
        var targetIndex = divideI32(targetCell - frameRegisterCellAddress(heapBase, frame, 0),
            RecordLayout.VALUE_CELL_BYTES);
        return bytecodeCallKernel(heapBase, state, frame, getter, 0, CALL_OPERATION_CALL,
            targetIndex, currentContext, stringSupport, arrayPrototype, bytecodeAddress,
            registers, pc, frame + FRAME_PC, receiver, instructionWords, 0, 0);
    }

    function isRestrictedPropertyAccessorKernel(heapBase, callable) {
        if (recordType(heapBase, callable) !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return 0;
        if (nativeFunctionMetadata(heapBase, callable) === NativeIntrinsics.THROW_TYPE_ERROR) return 1;
        return 0;
    }

    /* Native accessors use the same intrinsic implementation whether called
     * explicitly or by [[Get]]/[[Put]]. -1 leaves ordinary guest activations
     * to the existing accessor call path; 0 requests a guest TypeError. */
    function intrinsicPropertyAccessorKernel(heapBase, callable, target,
            receiver, argument, stringSupport) {
        if (recordType(heapBase, callable) !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return -1;
        var intrinsic = nativeFunctionMetadata(heapBase, callable);
        if (intrinsic !== NativeIntrinsics.OBJECT_PROTO_GET &&
                intrinsic !== NativeIntrinsics.OBJECT_PROTO_SET) return -1;
        return legacyPrototypeAccessorKernel(heapBase, target, receiver,
            argument, stringSupport, intrinsic);
    }

    function allocateObjectWithPrototypeKernel(
            heapBase, state, targetCell, prototype) {
        if (reserveNativeAllocationKernel(
                heapBase, state, OBJECT_RECORD_BYTES) === 0) return 0;
        var object = engineHeapBump(heapBase, state);
        if (object + OBJECT_RECORD_BYTES > engineHeapLimit(heapBase, state)) {
            return 0;
        }
        setRecordType(heapBase, object, RecordLayout.HEAP_TYPE_OBJECT);
        setRecordSize(heapBase, object, OBJECT_RECORD_BYTES);
        setRecordMark(heapBase, object, 0);
        setRecordFlags(heapBase, object, 0);
        setObjectPrototype(heapBase, object, prototype);
        setObjectPropertyHead(heapBase, object, 0);
        setObjectExtensible(heapBase, object, 1);
        setObjectReserved(heapBase, object, 0);
        setValueCellReference(targetCell, object);
        setEngineHeapBump(heapBase, state, object + OBJECT_RECORD_BYTES);
        return 1;
    }

    function allocateObjectKernel(heapBase, state, targetCell,
                                  stringSupport) {
        var prototypeCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.OBJECT_PROTOTYPE);
        var allocated = allocateObjectWithPrototypeKernel(
            heapBase, state, targetCell,
            valueCellReference(0, prototypeCell));
        return allocated;
    }

    function raiseReferenceErrorKernel(
            heapBase, state, frame, targetCell, missingName, stringSupport) {
        var suffixCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.NOT_DEFINED_SUFFIX);
        var message = concatenateStringsKernel(
            heapBase, state, missingName,
            valueCellReference(0, suffixCell));
        if (message === 0) return 0;
        return raiseErrorKernel(
            heapBase, state, frame, targetCell, message,
            RuntimeSupportLayout.REFERENCE_ERROR_PROTOTYPE, stringSupport);
    }

    function errorConstructorKernel(heapBase, state, targetCell, registerAddress,
            argumentsVector, argumentCount, stringSupport, platformServices,
            intrinsicId, pc, opcode, instructions, frame) {
        var messageCount = argumentCount;
        if (messageCount > 0) {
            var messageCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 0);
            if (messageCell === 0) return 0;
            if (valueCellTag(0, messageCell) === VALUE_TAG_UNDEFINED) messageCount = 0;
        }
        var converted = stringConstructorKernel(heapBase, state, targetCell,
            registerAddress, argumentsVector, messageCount, stringSupport,
            platformServices, NativeIntrinsics.STRING_CONSTRUCTOR,
            pc, opcode, instructions, frame);
        if (converted !== 1) return converted;
        var prototypeIndex = ERROR_CONSTRUCTOR_PROTOTYPE_BASE +
            (intrinsicId - NativeIntrinsics.FIRST_ERROR_CONSTRUCTOR) *
            ERROR_CONSTRUCTOR_RECORD_STRIDE;
        var message = 0;
        if (messageCount !== 0) message = valueCellReference(0, targetCell);
        return allocateErrorKernel(heapBase, state, targetCell,
            message, prototypeIndex, stringSupport);
    }

    function allocateErrorKernel(
            heapBase, state, targetCell, message, prototypeIndex, stringSupport) {
        /* Names live on Error prototypes. Zero is the absent-message
         * sentinel, distinct from a reference to the empty string. */
        var errorBytes = errorRecordBytesKernel(message);
        if (reserveNativeAllocationKernel(
                heapBase, state, errorBytes) === 0) return 0;
        return initializeErrorKernel(heapBase, state, targetCell, message,
            prototypeIndex, stringSupport);
    }

    function errorRecordBytesKernel(message) {
        var bytes = OBJECT_RECORD_BYTES;
        if (message !== 0) bytes = bytes + RecordLayout.PROPERTY_STORAGE_SINGLE_BYTES;
        return bytes;
    }

    /* No reservation, collection or callback: the caller owns the entire
     * record budget before either a constructor or raised-error commit. */
    function initializeErrorKernel(
            heapBase, state, targetCell, message, prototypeIndex, stringSupport) {
        var errorBytes = errorRecordBytesKernel(message);
        var errorObject = engineHeapBump(heapBase, state);
        var errorStorage = errorObject + OBJECT_RECORD_BYTES;
        var errorEnd = errorObject + errorBytes;
        if (errorEnd > engineHeapLimit(heapBase, state)) return 0;
        var prototypeCell = vectorCellAddress(
            heapBase, stringSupport, prototypeIndex);
        setRecordType(heapBase, errorObject, RecordLayout.HEAP_TYPE_OBJECT);
        setRecordSize(heapBase, errorObject, OBJECT_RECORD_BYTES);
        setRecordMark(heapBase, errorObject, 0);
        setRecordFlags(heapBase, errorObject, OBJECT_CLASS_ERROR_FLAG);
        setObjectPrototype(heapBase, errorObject,
            valueCellReference(0, prototypeCell));
        setObjectPropertyHead(heapBase, errorObject, 0);
        setObjectExtensible(heapBase, errorObject, 1);
        setObjectReserved(heapBase, errorObject, 0);
        if (message !== 0) {
            initializeOwnPropertyStorageKernel(heapBase, errorObject, errorStorage, 1);
            initializeOwnDataEntryKernel(heapBase, errorObject, 1,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.MESSAGE_KEY),
                PropertyAttributes.WRITABLE | PropertyAttributes.CONFIGURABLE, message);
        }
        setValueCellReference(targetCell, errorObject);
        setEngineHeapBump(
            heapBase, state, errorEnd);
        return 1;
    }

    /* Error construction and lexical handler entry are one allocation
     * transaction. Reserving them independently can consume a fitting small
     * arena with a new error, then fail its catch binding on every retry.
     * Prepare the handler's immutable constants first, reserve both records,
     * and commit without another arena-selection opportunity. */
    function raiseErrorKernel(heapBase, state, frame, targetCell, message,
            prototypeIndex, stringSupport) {
        var catchFrame = findNativeCatchFrameKernel(heapBase, frame);
        var catchHandler = 0, catchName = 0, catchBytes = 0;
        if (catchFrame !== 0) {
            catchHandler = frameHandler(heapBase, catchFrame);
            if ((recordFlags(heapBase, catchHandler) & RecordLayout.HANDLER_LEXICAL_BINDING_FLAG) !== 0) {
                var constants = executionProgramConstantsKernel(
                    heapBase, state, frameProgram(heapBase, catchFrame));
                if (constants === 0) return 0;
                var nameCell = vectorCellAddress(heapBase, constants,
                    handlerBindingSlot(heapBase, catchHandler));
                if (valueCellTag(0, nameCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
                catchName = valueCellReference(0, nameCell);
                catchBytes = ENVIRONMENT_FIXED_BYTES + RecordLayout.VALUE_CELL_BYTES;
            }
        }
        var bytes = errorRecordBytesKernel(message) + catchBytes;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        if (initializeErrorKernel(heapBase, state, targetCell, message,
                prototypeIndex, stringSupport) === 0) return 0;
        if (catchFrame === 0) return 0;
        var preparedEnvironment = 0;
        if (catchBytes !== 0) {
            preparedEnvironment = initializeCatchEnvironmentKernel(heapBase, state,
                handlerEnvironment(heapBase, catchHandler), catchName, targetCell);
        }
        return enterExceptionHandlerKernel(heapBase, state, frame, catchFrame,
            targetCell, preparedEnvironment);
    }

    function raiseConstructorErrorKernel(heapBase, state, frame, targetCell, stringSupport, code, pc) {
        var constants = executionProgramConstantsKernel(heapBase, state, frameProgram(heapBase, frame));
        if (constants === 0) return 0;
        var index = load32(code + (pc + FOURTH_OPERAND) * WORD_BYTES);
        var message = valueCellReference(0, vectorCellAddress(heapBase, constants, index));
        return raiseErrorKernel(heapBase, state, frame, targetCell, message,
            RuntimeSupportLayout.TYPE_ERROR_PROTOTYPE, stringSupport);
    }

    function raiseTypeErrorKernel(heapBase, state, frame, targetCell, stringSupport) {
        return raiseErrorKernel(heapBase, state, frame, targetCell,
            valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.NOT_CALLABLE_MESSAGE)),
            RuntimeSupportLayout.TYPE_ERROR_PROTOTYPE, stringSupport);
    }

    function propertyAccessTypeErrorKernel(heapBase, state, frame, pc, opcode,
                                           instructions, stringSupport) {
        return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
            instructions, stringSupport, RuntimeSupportLayout.NULL_PROPERTY_MESSAGE);
    }

    /* Ordinary rejection is a language result, not a missing interpreter
     * feature. Sloppy code continues; strict code enters the guest handler.
     * Allocation failure or an uncaught exception retains the existing exit
     * protocol rather than discarding the operands or inventing a host call. */
    function rejectedPropertyWriteKernel(heapBase, state, frame, pc, opcode,
            instructions, stringSupport, instructionWords, action) {
        if ((programFlags(heapBase, frameProgram(heapBase, frame)) & PROGRAM_FLAG_STRICT) === 0) {
            setFramePC(heapBase, frame, pc + instructionWords);
            setEngineCurrentFrame(heapBase, state, frame);
            setEngineInstructions(heapBase, state, instructions + 1);
            setEngineExitReason(heapBase, state, NATIVE_INTERNAL_RESUME);
            return NATIVE_INTERNAL_RESUME;
        }
        var message = RuntimeSupportLayout.WRITE_NON_WRITABLE_MESSAGE;
        if (action === PropertyWriteAction.NO_SETTER) message = RuntimeSupportLayout.WRITE_NO_SETTER_MESSAGE;
        else if (action === PropertyWriteAction.NOT_EXTENSIBLE) message = RuntimeSupportLayout.WRITE_NOT_EXTENSIBLE_MESSAGE;
        return typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
            instructions, stringSupport, message);
    }

    function typeErrorAtInstructionKernel(heapBase, state, frame, pc, opcode,
            instructions, stringSupport, messageIndex) {
        /* A private tagged scratch cell leaves the original operands intact
         * if error/catch-environment allocation needs a collection and retry. */
        var errorCell = engineScratchLeftAddress(heapBase, state);
        if (raiseErrorKernel(heapBase, state, frame, errorCell,
                valueCellReference(0, vectorCellAddress(heapBase, stringSupport,
                    messageIndex)),
                RuntimeSupportLayout.TYPE_ERROR_PROTOTYPE, stringSupport) === 0) {
            return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
        }
        setEngineInstructions(heapBase, state, instructions + 1);
        setEngineExitReason(heapBase, state, NATIVE_INTERNAL_RESUME);
        return NATIVE_INTERNAL_RESUME;
    }

    function objectCreateKernel(
            heapBase, state, targetCell, registerAddress,
            argumentsVector, argumentCount) {
        if (argumentCount !== 1) return 0;
        var prototypeCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (prototypeCell === 0) return 0;
        var prototypeTag = valueCellTag(0, prototypeCell);
        if (prototypeTag === RecordLayout.VALUE_TAG_REFERENCE) {
            prototypeCell = valueCellReference(0, prototypeCell);
            var prototypeType = recordType(heapBase, prototypeCell);
            var prototypeSupported = 0;
            if (prototypeType >= RecordLayout.HEAP_TYPE_OBJECT) {
                if (prototypeType <= RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    prototypeSupported = 1;
                }
            }
            if (prototypeType === RecordLayout.HEAP_TYPE_REGEXP) {
                prototypeSupported = 1;
            } else if (prototypeType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                prototypeSupported = 1;
            }
            if (prototypeSupported === 0) return 0;
        } else if (prototypeTag !== VALUE_TAG_NULL) {
            return 0;
        } else prototypeCell = 0;
        if (allocateObjectWithPrototypeKernel(
                heapBase, state, targetCell, prototypeCell) === 0) return 2;
        return 1;
    }

    function objectConstructorKernel(
            heapBase, state, targetCell, registerAddress,
            argumentsVector, argumentCount, stringSupport) {
        if (argumentCount > 0) {
            var sourceCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 0);
            if (sourceCell === 0) return 0;
            var sourceTag = valueCellTag(0, sourceCell);
            if (sourceTag === RecordLayout.VALUE_TAG_REFERENCE) {
                var source = valueCellReference(0, sourceCell);
                var sourceType = recordType(heapBase, source);
                if (sourceType !== RecordLayout.HEAP_TYPE_STRING) {
                    copyValueCell(targetCell, sourceCell);
                    return 1;
                }
                return boxPrimitiveKernel(heapBase, state, targetCell, sourceCell, stringSupport);
            }
            if (sourceTag !== VALUE_TAG_UNDEFINED) {
                if (sourceTag !== VALUE_TAG_NULL) return boxPrimitiveKernel(
                    heapBase, state, targetCell, sourceCell, stringSupport);
            }
        }
        return allocateObjectKernel(
            heapBase, state, targetCell, stringSupport);
    }

    function boxPrimitiveKernel(heapBase, state, target, source, stringSupport) {
        var tag = valueCellTag(0, source), prototypeIndex = RuntimeSupportLayout.NUMBER_PROTOTYPE;
        var entries = 1, length = 0;
        if (tag === VALUE_TAG_REFERENCE) {
            var string = valueCellReference(0, source);
            if (recordType(heapBase, string) !== RecordLayout.HEAP_TYPE_STRING) return 0;
            prototypeIndex = RuntimeSupportLayout.STRING_PROTOTYPE;
            entries = 2;
            length = stringLength(heapBase, string);
        } else if (tag === VALUE_TAG_TRUE || tag === VALUE_TAG_FALSE) prototypeIndex = RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
        else if (tag !== VALUE_TAG_INT32 && tag !== VALUE_TAG_DOUBLE) return 0;
        var bytes = OBJECT_RECORD_BYTES + RecordLayout.PROPERTY_STORAGE_RECORD_BYTES +
            entries * RecordLayout.PROPERTY_STORAGE_ENTRY_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var object = engineHeapBump(heapBase, state), storage = object + OBJECT_RECORD_BYTES;
        setRecordType(heapBase, object, RecordLayout.HEAP_TYPE_OBJECT);
        setRecordSize(heapBase, object, OBJECT_RECORD_BYTES);
        setRecordMark(heapBase, object, 0);
        setRecordFlags(heapBase, object, ObjectClassFlags.PRIMITIVE_WRAPPER);
        setObjectPrototype(heapBase, object, valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, prototypeIndex)));
        setObjectExtensible(heapBase, object, 1);
        setObjectReserved(heapBase, object, 0);
        initializeOwnPropertyStorageKernel(heapBase, object, storage, entries);
        initializeOwnDataEntryKernel(heapBase, object, 1,
            vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.PRIMITIVE_VALUE_KEY), 0, 0);
        copyValueCell(ownPropertyEntryValueCellKernel(heapBase, object, 1), source);
        if (entries === 2) {
            initializeOwnDataEntryKernel(heapBase, object, 2,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY), 0, 0);
            setValueCellInt32(ownPropertyEntryValueCellKernel(heapBase, object, 2), length);
        }
        setEngineHeapBump(heapBase, state, object + bytes);
        setValueCellReference(target, object);
        return 1;
    }

    function unsignedWordLessKernel(left, right) {
        if ((left ^ MINIMUM_INT32) < (right ^ MINIMUM_INT32)) return 1;
        return 0;
    }

    function unsignedWordCellKernel(target, word) {
        if (word >= 0) setValueCellInt32(target, word);
        else {
            var mantissa = word & IEEE754_ABSOLUTE_MASK;
            setValueCellDoubleBits(target, mantissa << UINT32_MANTISSA_LOW_SHIFT,
                POSITIVE_2147483648_HIGH | (mantissa >>> UINT32_MANTISSA_HIGH_SHIFT));
        }
        return 1;
    }

    function initializeArrayHeaderKernel(heapBase, array, vector, prototype, length) {
        setRecordType(heapBase, array, RecordLayout.HEAP_TYPE_ARRAY);
        setRecordSize(heapBase, array, ARRAY_RECORD_BYTES);
        setRecordMark(heapBase, array, 0);
        setRecordFlags(heapBase, array, 0);
        setArrayPrototype(heapBase, array, prototype);
        setArrayPropertyHead(heapBase, array, 0);
        setArrayElements(heapBase, array, vector);
        setArrayReserved(heapBase, array, 0);
        setArrayLength(heapBase, array, length);
        setArrayHasIndexedDescriptors(heapBase, array, 0);
        return 1;
    }

    function allocateArrayKernel(heapBase, state, targetCell, capacity,
                                 arrayPrototype) {
        var vectorBytes = RecordLayout.VECTOR_CELLS + capacity * RecordLayout.VALUE_CELL_BYTES;
        var allocationBytes = vectorBytes + ARRAY_RECORD_BYTES;
        if (allocationBytes < vectorBytes) return 0;
        if (reserveNativeAllocationKernel(
                heapBase, state, allocationBytes) === 0) return 0;
        var vector = engineHeapBump(heapBase, state);
        var array = vector + vectorBytes;
        if (array + ARRAY_RECORD_BYTES > engineHeapLimit(heapBase, state)) {
            return 0;
        }
        setRecordType(heapBase, vector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, vector, vectorBytes);
        setRecordMark(heapBase, vector, 0);
        setRecordFlags(heapBase, vector, 0);
        /* MAKE_ARRAY is the array-literal opcode: its operand is both the
         * initial backing capacity and the observable literal length. Holes
         * remain absent because their value cells stay undefined. */
        setVectorLength(heapBase, vector, capacity);
        setVectorCapacity(heapBase, vector, capacity);
        var clearedArrayCells = clearAbsentValueCellsKernel(
            heapBase, vector, 0, capacity);
        initializeArrayHeaderKernel(heapBase, array, vector, arrayPrototype,
            vectorLength(heapBase, vector));
        setValueCellReference(targetCell, array);
        setEngineHeapBump(heapBase, state, array + ARRAY_RECORD_BYTES);
        return 1;
    }

    /* Reclaimed vector storage contains bytes from its previous owner.  A
     * freshly allocated array must publish only absent elements until its
     * caller fills them; otherwise an allocation-triggered collection can
     * interpret an old reference as a live element, or a later length growth
     * can resurrect an already reclaimed object. */
    function clearAbsentValueCellsKernel(heapBase, vector, first, end) {
        var index = first;
        while (index < end) {
            var cell = vectorCellAddress(heapBase, vector, index);
            store32(cell, 0);
            store32(cell + RecordLayout.VALUE_CELL_LOW, 0);
            store32(cell + RecordLayout.VALUE_CELL_HIGH, 0);
            index = index + 1;
        }
        return index;
    }

    function initializeDataPropertyKernel(
            heapBase, property, nextProperty, keyCell, attributes,
            valueTag, valuePayload) {
        setRecordType(heapBase, property, RecordLayout.HEAP_TYPE_PROPERTY);
        setRecordSize(heapBase, property, RecordLayout.PROPERTY_RECORD_BYTES);
        setRecordMark(heapBase, property, 0);
        setRecordFlags(heapBase, property, 0);
        setPropertyNext(heapBase, property, nextProperty);
        setPropertyKey(heapBase, property, valueCellReference(0, keyCell));
        setPropertyAttributes(heapBase, property, attributes);
        setPropertyReserved(heapBase, property, 0);
        var valueCell = propertyValueCellAddress(heapBase, property);
        if (valueTag === RecordLayout.VALUE_TAG_REFERENCE) setValueCellReference(valueCell, valuePayload);
        else if (valueTag === VALUE_TAG_TRUE) setValueCellTrue(valueCell);
        else if (valueTag === VALUE_TAG_FALSE) setValueCellFalse(valueCell);
        else if (valueTag === VALUE_TAG_NULL) setValueCellNull(valueCell);
        else setValueCellInt32(valueCell, valuePayload);
        return 1;
    }

    function allocateRegexpKernel(heapBase, state, targetCell, patternCell,
                                  flagsCell, stringSupport) {
        if (valueCellTag(0, patternCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        if (valueCellTag(0, flagsCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var regexpAllocationBytes =
            REGEXP_RECORD_BYTES + RecordLayout.PROPERTY_RECORD_BYTES * 5;
        if (reserveNativeAllocationKernel(
                heapBase, state, regexpAllocationBytes) === 0) return 0;
        var regexp = engineHeapBump(heapBase, state);
        var sourceProperty = regexp + REGEXP_RECORD_BYTES;
        var globalProperty = sourceProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var ignoreCaseProperty = globalProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var multilineProperty = ignoreCaseProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var lastIndexProperty = multilineProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var allocationEnd = lastIndexProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        if (allocationEnd > engineHeapLimit(heapBase, state)) {
            return 0;
        }
        var prototypeCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.REGEXP_PROTOTYPE);
        var pattern = valueCellReference(0, patternCell);
        var flags = valueCellReference(0, flagsCell);
        var source = pattern;
        if (stringLength(heapBase, source) === 0) {
            source = valueCellReference(0, vectorCellAddress(
                heapBase, stringSupport, RuntimeSupportLayout.EMPTY_REGEXP_SOURCE));
        }
        var hasGlobal = 0;
        var hasIgnoreCase = 0;
        var hasMultiline = 0;
        var flagIndex = 0;
        while (flagIndex < stringLength(heapBase, flags)) {
            var flag = stringCharacterCodeUnit(heapBase, flags, flagIndex) & 65535;
            if (flag === 103) hasGlobal = 1;
            else if (flag === 105) hasIgnoreCase = 1;
            else if (flag === 109) hasMultiline = 1;
            flagIndex = flagIndex + 1;
        }
        var globalValueKind = VALUE_TAG_FALSE;
        var ignoreCaseValueKind = VALUE_TAG_FALSE;
        var multilineValueKind = VALUE_TAG_FALSE;
        if (hasGlobal === 1) globalValueKind = VALUE_TAG_TRUE;
        if (hasIgnoreCase === 1) ignoreCaseValueKind = VALUE_TAG_TRUE;
        if (hasMultiline === 1) multilineValueKind = VALUE_TAG_TRUE;
        setRecordType(heapBase, regexp, RecordLayout.HEAP_TYPE_REGEXP);
        setRecordSize(heapBase, regexp, REGEXP_RECORD_BYTES);
        setRecordMark(heapBase, regexp, 0);
        setRecordFlags(heapBase, regexp, 0);
        setRegexpPattern(heapBase, regexp, pattern);
        setRegexpFlags(heapBase, regexp, flags);
        setRegexpPrototype(heapBase, regexp,
                           valueCellReference(0, prototypeCell));
        setRegexpPropertyHead(heapBase, regexp, sourceProperty);
        var initializedProperty = initializeDataPropertyKernel(
            heapBase, sourceProperty, globalProperty,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.REGEXP_SOURCE_KEY), 0, RecordLayout.VALUE_TAG_REFERENCE, source);
        initializedProperty = initializeDataPropertyKernel(
            heapBase, globalProperty, ignoreCaseProperty,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.REGEXP_GLOBAL_KEY), 0,
            globalValueKind, 0);
        initializedProperty = initializeDataPropertyKernel(
            heapBase, ignoreCaseProperty, multilineProperty,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.REGEXP_IGNORE_CASE_KEY), 0,
            ignoreCaseValueKind, 0);
        initializedProperty = initializeDataPropertyKernel(
            heapBase, multilineProperty, lastIndexProperty,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.REGEXP_MULTILINE_KEY), 0,
            multilineValueKind, 0);
        initializedProperty = initializeDataPropertyKernel(
            heapBase, lastIndexProperty, 0,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.REGEXP_LAST_INDEX_KEY),
            PROPERTY_ATTRIBUTE_WRITABLE, VALUE_TAG_INT32, 0);
        setValueCellReference(targetCell, regexp);
        setEngineHeapBump(heapBase, state, allocationEnd);
        return 1;
    }

    function regexpConstructorKernel(
            heapBase, state, targetCell, registerAddress, argumentsVector,
            argumentCount, stringSupport, callOperation) {
        var emptyStringCell = vectorCellAddress(
            heapBase, stringSupport, STRING_SUPPORT_EMPTY);
        var patternCell = emptyStringCell;
        var flagsCell = emptyStringCell;
        if (argumentCount > 0) {
            var suppliedPatternCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, 0);
            if (suppliedPatternCell === 0) return 0;
            if (valueCellTag(0, suppliedPatternCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                var suppliedPattern = valueCellReference(0, suppliedPatternCell);
                var suppliedPatternType = recordType(heapBase, suppliedPattern);
                if (suppliedPatternType === RecordLayout.HEAP_TYPE_STRING) {
                    patternCell = suppliedPatternCell;
                } else if (suppliedPatternType === RecordLayout.HEAP_TYPE_REGEXP) {
                    if (argumentCount > 1) return 0;
                    if (callOperation === CALL_OPERATION_CALL) {
                        setValueCellReference(targetCell, suppliedPattern);
                        return 1;
                    }
                    /* The complete guest constructor normalizes copies
                     * before invoking this allocation-only bootstrap path. */
                    return 0;
                } else return 0;
            } else if (valueCellTag(0, suppliedPatternCell) !==
                       VALUE_TAG_UNDEFINED) return 0;
        }
        if (argumentCount > 1) {
            var suppliedFlagsCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, 1);
            if (suppliedFlagsCell === 0) return 0;
            if (valueCellTag(0, suppliedFlagsCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                var suppliedFlags = valueCellReference(0, suppliedFlagsCell);
                if (recordType(heapBase, suppliedFlags) !== RecordLayout.HEAP_TYPE_STRING) {
                    return 0;
                }
                flagsCell = suppliedFlagsCell;
            } else if (valueCellTag(0, suppliedFlagsCell) !==
                       VALUE_TAG_UNDEFINED) return 0;
        }
        var flagsAddress = valueCellReference(0, flagsCell);
        var seenGlobal = 0;
        var seenIgnoreCase = 0;
        var seenMultiline = 0;
        var flagIndex = 0;
        while (flagIndex < stringLength(heapBase, flagsAddress)) {
            var flag = stringCharacterCodeUnit(
                heapBase, flagsAddress, flagIndex) & 65535;
            if (flag === 103) {
                if (seenGlobal === 1) return 0;
                seenGlobal = 1;
            } else if (flag === 105) {
                if (seenIgnoreCase === 1) return 0;
                seenIgnoreCase = 1;
            } else if (flag === 109) {
                if (seenMultiline === 1) return 0;
                seenMultiline = 1;
            } else return 0;
            flagIndex = flagIndex + 1;
        }
        if (allocateRegexpKernel(heapBase, state, targetCell, patternCell,
                                 flagsCell, stringSupport) === 0) return 2;
        return 1;
    }

    function ownKeyPositionBeforeKernel(heapBase, keys, left, right) {
        var leftKey = valueCellReference(0, vectorCellAddress(heapBase, keys, left));
        var rightKey = valueCellReference(0, vectorCellAddress(heapBase, keys, right));
        return ownKeyBeforeKernel(arrayIndexWordKernel(heapBase, leftKey), left,
            arrayIndexWordKernel(heapBase, rightKey), right);
    }

    function siftOwnKeyOrderKernel(heapBase, keys, order, root, length) {
        var child = root * 2 + 1;
        while (child < length) {
            if (child + 1 < length && ownKeyPositionBeforeKernel(heapBase, keys,
                    integerVectorValue(heapBase, order, child),
                    integerVectorValue(heapBase, order, child + 1)) !== 0) child = child + 1;
            var value = integerVectorValue(heapBase, order, root);
            var childValue = integerVectorValue(heapBase, order, child);
            if (ownKeyPositionBeforeKernel(heapBase, keys, value, childValue) === 0) break;
            setIntegerVectorValue(heapBase, order, root, childValue);
            setIntegerVectorValue(heapBase, order, child, value);
            root = child;
            child = root * 2 + 1;
        }
        return 0;
    }

    /* Sort positions, not guest keys: original positions give non-index names
     * stable insertion order. Reserved integer scratch needs no allocation or
     * guest callback while sorting and applying the permutation. */
    function orderOwnKeyVectorKernel(heapBase, keys, order, length) {
        var index = 0;
        while (index < length) {
            setIntegerVectorValue(heapBase, order, index, index);
            index = index + 1;
        }
        var root = length >>> 1;
        while (root > 0) {
            root = root - 1;
            siftOwnKeyOrderKernel(heapBase, keys, order, root, length);
        }
        var end = length - 1;
        while (end > 0) {
            var first = integerVectorValue(heapBase, order, 0);
            setIntegerVectorValue(heapBase, order, 0, integerVectorValue(heapBase, order, end));
            setIntegerVectorValue(heapBase, order, end, first);
            siftOwnKeyOrderKernel(heapBase, keys, order, 0, end);
            end = end - 1;
        }
        index = 0;
        while (index < length) {
            var position = index;
            var saved = valueCellReference(0, vectorCellAddress(heapBase, keys, position));
            var next = integerVectorValue(heapBase, order, position);
            while (next !== index) {
                setValueCellReference(vectorCellAddress(heapBase, keys, position),
                    valueCellReference(0, vectorCellAddress(heapBase, keys, next)));
                setIntegerVectorValue(heapBase, order, position, position);
                position = next;
                next = integerVectorValue(heapBase, order, position);
            }
            setValueCellReference(vectorCellAddress(heapBase, keys, position), saved);
            setIntegerVectorValue(heapBase, order, position, position);
            index = index + 1;
        }
        return 1;
    }

    function getKeysKernel(heapBase, state, targetCell, sourceCell,
                           arrayPrototype, arrayLengthKey, mode, stringSupport) {
        var object = 0;
        var type = 0;
        var property = 0;
        /* Null/undefined skip enumeration. Number/boolean primitives have
         * no own keys, but for-in must still enumerate their prototypes:
         * ToObject does not mean discarding inherited enumerable names.
         * Borrowing the prototype avoids allocating an unobservable wrapper. */
        if (valueCellTag(0, sourceCell) === RecordLayout.VALUE_TAG_REFERENCE) {
            object = valueCellReference(0, sourceCell);
            type = recordType(heapBase, object);
            if (objectReferenceIsObjectKernel(heapBase, object) === 0) return 0;
            if (type === RecordLayout.HEAP_TYPE_ARRAY) {
                property = lastOwnPropertyEntryKernel(heapBase, object);
            } else property = lastOwnPropertyEntryKernel(heapBase, object);
        } else if (mode === EnumerationMode.INHERITED_ENUMERABLE) {
            var sourceTag = valueCellTag(0, sourceCell);
            var primitivePrototypeIndex = -1;
            if (sourceTag === VALUE_TAG_INT32 || sourceTag === VALUE_TAG_DOUBLE) {
                primitivePrototypeIndex = RuntimeSupportLayout.NUMBER_PROTOTYPE;
            } else if (sourceTag === VALUE_TAG_TRUE || sourceTag === VALUE_TAG_FALSE) {
                primitivePrototypeIndex = RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
            }
            if (primitivePrototypeIndex >= 0) {
                object = valueCellReference(0, vectorCellAddress(heapBase,
                    stringSupport, primitivePrototypeIndex));
                type = recordType(heapBase, object);
            }
        }
        var sourceElements = 0;
        var sourceLength = 0;
        var indexedCount = 0;
        var virtualElements = 0, privateWrapperKey = 0;
        if (type === RecordLayout.HEAP_TYPE_OBJECT &&
                (recordFlags(heapBase, object) & ObjectClassFlags.PRIMITIVE_WRAPPER) !== 0) {
            privateWrapperKey = valueCellReference(0, vectorCellAddress(heapBase,
                stringSupport, RuntimeSupportLayout.PRIMITIVE_VALUE_KEY));
            var wrappedCell = primitiveWrapperValueCellKernel(heapBase, object, stringSupport);
            if (wrappedCell !== 0 && valueCellTag(0, wrappedCell) === VALUE_TAG_REFERENCE) {
                var wrappedString = valueCellReference(0, wrappedCell);
                if (recordType(heapBase, wrappedString) === RecordLayout.HEAP_TYPE_STRING) {
                    sourceLength = stringLength(heapBase, wrappedString);
                    virtualElements = 1;
                }
            }
        } else if (type === RecordLayout.HEAP_TYPE_BUFFER_VIEW &&
                bufferViewKind(heapBase, object) !== BUFFER_KIND_ARRAY_BUFFER) {
            sourceLength = bufferViewLength(heapBase, object);
            virtualElements = 1;
        }
        if (virtualElements !== 0) indexedCount = sourceLength;
        if (type === RecordLayout.HEAP_TYPE_ARRAY) {
            sourceElements = arrayElements(heapBase, object);
            sourceLength = vectorLength(heapBase, sourceElements);
            var sourceIndex = 0;
            while (sourceIndex < sourceLength) {
                if (enumerationArrayIndexIncludedKernel(heapBase, state, object, sourceIndex, mode) === 1) {
                    indexedCount = indexedCount + 1;
                }
                sourceIndex = sourceIndex + 1;
            }
        }
        var ownCount = 0;
        var ancestor = 0;
        var virtualIndices = virtualElements;
        if (type === RecordLayout.HEAP_TYPE_ARRAY) virtualIndices = 1;
        var virtualLength = 0;
        if (mode === EnumerationMode.OWN_NAMES &&
                ((type === RecordLayout.HEAP_TYPE_ARRAY && arrayReserved(heapBase, object) === 0) ||
                 (privateWrapperKey !== 0 && virtualElements !== 0))) virtualLength = 1;
        var keyOrderNeeded = 0, laterIndexWord = -1;
        if (object !== 0) {
            property = lastOwnPropertyEntryKernel(heapBase, object);
            while (property !== 0) {
                var includedOwnEntry = enumerationOwnEntryIncludedKernel(heapBase, object, property,
                    mode, privateWrapperKey, sourceLength, virtualIndices, arrayLengthKey, virtualLength);
                ownCount = ownCount + includedOwnEntry;
                if (includedOwnEntry !== 0 && mode !== EnumerationMode.INHERITED_ENUMERABLE) {
                    var indexWord = arrayIndexWordKernel(heapBase,
                        ownPropertyEntryKeyKernel(heapBase, object, property));
                    if (indexWord === -1) {
                        if (laterIndexWord !== -1) keyOrderNeeded = 1;
                    } else {
                        if (virtualLength !== 0 || (laterIndexWord !== -1 &&
                                ownKeyBeforeKernel(laterIndexWord, 0, indexWord, 0) !== 0)) keyOrderNeeded = 1;
                        laterIndexWord = indexWord;
                    }
                }
                property = previousOwnPropertyEntryKernel(heapBase, object, property);
            }
            ancestor = objectPrototypeReferenceKernel(heapBase, object);
        }
        if (mode !== EnumerationMode.INHERITED_ENUMERABLE) {
            if (object === 0) return 0;
            ancestor = 0;
        }
        var count = indexedCount + ownCount + virtualLength;
        while (ancestor !== 0) {
            var ancestorType = recordType(heapBase, ancestor);
            if (ancestorType === RecordLayout.HEAP_TYPE_ARRAY) {
                if (vectorLength(heapBase, arrayElements(heapBase, ancestor)) !== 0) return 0;
            } else if (ancestorType < RecordLayout.HEAP_TYPE_OBJECT ||
                       ancestorType > RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
            count = count + enumerationOwnCountKernel(
                heapBase, state, object, ancestor, arrayLengthKey, stringSupport);
            ancestor = objectPrototypeReferenceKernel(heapBase, ancestor);
        }
        var vectorBytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        if (vectorBytes < VECTOR_FIXED_BYTES) return 0;
        var getKeysAllocationBytes = vectorBytes + ARRAY_RECORD_BYTES;
        if (getKeysAllocationBytes < vectorBytes) return 0;
        var keyOrderBytes = 0;
        if (keyOrderNeeded !== 0) {
            keyOrderBytes = integerVectorRecordBytesKernel(count);
            getKeysAllocationBytes = getKeysAllocationBytes + keyOrderBytes;
            if (getKeysAllocationBytes < keyOrderBytes) return 0;
        }
        if (reserveNativeAllocationKernel(
                heapBase, state, getKeysAllocationBytes) === 0) return 0;
        var vector = engineHeapBump(heapBase, state);
        var array = vector + vectorBytes;
        if (array + ARRAY_RECORD_BYTES + keyOrderBytes > engineHeapLimit(heapBase, state)) {
            return 0;
        }
        setRecordType(heapBase, vector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, vector, vectorBytes);
        setRecordMark(heapBase, vector, 0);
        setRecordFlags(heapBase, vector, 0);
        setVectorLength(heapBase, vector, count);
        setVectorCapacity(heapBase, vector, count);
        var clearedKeyCells = clearAbsentValueCellsKernel(
            heapBase, vector, 0, indexedCount);
        /* Preserve each owner's insertion order, nearest owner first. Own
         * entries need no duplicate probes; only inherited candidates query
         * nearer owners, including their non-enumerable shadows. */
        var owner = object;
        var segmentStart = indexedCount + virtualLength;
        var ownerCount = ownCount;
        while (owner !== 0) {
            var segmentEnd = segmentStart + ownerCount;
            var index = segmentEnd - 1;
            property = lastOwnPropertyEntryKernel(heapBase, owner);
            while (property !== 0) {
                var includeEntry = 0;
                if (owner === object) includeEntry = enumerationOwnEntryIncludedKernel(heapBase, owner, property,
                    mode, privateWrapperKey, sourceLength, virtualIndices, arrayLengthKey, virtualLength);
                else if ((ownPropertyEntryAttributesKernel(heapBase, owner, property) & PROPERTY_ATTRIBUTE_ENUMERABLE) !== 0) includeEntry = 1;
                if (includeEntry !== 0) {
                    var key = ownPropertyEntryKeyKernel(heapBase, owner, property);
                    if (owner === object || enumerationKeyVisibleKernel(
                            heapBase, state, object, owner, key, arrayLengthKey, stringSupport) === 1) {
                        setValueCellReference(vectorCellAddress(heapBase, vector, index), key);
                        index = index - 1;
                    }
                }
                property = previousOwnPropertyEntryKernel(heapBase, owner, property);
            }
            segmentStart = segmentEnd;
            owner = objectPrototypeReferenceKernel(heapBase, owner);
            if (mode !== EnumerationMode.INHERITED_ENUMERABLE) owner = 0;
            if (owner !== 0) ownerCount = enumerationOwnCountKernel(
                heapBase, state, object, owner, arrayLengthKey, stringSupport);
        }
        initializeArrayHeaderKernel(heapBase, array, vector, arrayPrototype,
            vectorLength(heapBase, vector));
        var keyOrder = array + ARRAY_RECORD_BYTES;
        if (keyOrderBytes !== 0) initializeIntegerVectorKernel(heapBase, keyOrder, count, 0);
        setValueCellReference(targetCell, array);
        setEngineHeapBump(heapBase, state, array + ARRAY_RECORD_BYTES + keyOrderBytes);
        if (virtualLength !== 0) setValueCellReference(
            vectorCellAddress(heapBase, vector, indexedCount), arrayLengthKey);
        /* Publish the result before allocating index strings. The ordinary
         * frame register is then a GC root even if allocation needs a retry.
         * Holes are absent properties, unlike present undefined elements. */
        var keyIndex = 0;
        var elementIndex = 0;
        while (elementIndex < sourceLength) {
            if (virtualElements !== 0 || enumerationArrayIndexIncludedKernel(
                    heapBase, state, object, elementIndex, mode) === 1) {
                if (integerRadixStringKernel(heapBase, state,
                        vectorCellAddress(heapBase, vector, keyIndex),
                        elementIndex, 10) !== 1) return 0;
                keyIndex = keyIndex + 1;
            }
            elementIndex = elementIndex + 1;
        }
        if (keyOrderBytes !== 0) orderOwnKeyVectorKernel(heapBase, vector, keyOrder, count);
        return 1;
    }

    /* Resolve only: the opcode owns the copy direction. This keeps the shared
     * bounds/ancestor checks while avoiding three unused call arguments and a
     * read/write branch on every local access. Accessors lower inline in both
     * backends, and the returned cell remains owned by its environment. */
    function environmentCellOwnerKernel(heapBase, cell, slot) {
        return cell - heapBase - RecordLayout.ENVIRONMENT_CELLS - slot * RecordLayout.VALUE_CELL_BYTES;
    }

    function immutableBindingCellKernel(heapBase, environment, cell) {
        while (environment !== 0) {
            if ((recordFlags(heapBase, environment) & RecordLayout.ENVIRONMENT_IMMUTABLE_BINDING_FLAG) !== 0 &&
                    cell === environmentCellAddress(heapBase, environment, 0)) return 1;
            environment = environmentParent(heapBase, environment);
        }
        return 0;
    }

    function resolveLocalBindingCellKernel(heapBase, environment, depth, slot) {
        var resolvedEnvironment = environment;
        while (depth > 0) {
            if (resolvedEnvironment === 0) return 0;
            resolvedEnvironment = environmentParent(
                heapBase, resolvedEnvironment);
            depth = depth - 1;
        }
        if (resolvedEnvironment === 0) return 0;
        if (slot < 0) return 0;
        if (slot >= environmentCount(heapBase, resolvedEnvironment)) return 0;
        return environmentCellAddress(heapBase, resolvedEnvironment, slot);
    }

    function recordOpcodeOperandTagsKernel(heapBase, state, opcode, left, right) {
        if (left >= 0 && left < RecordLayout.ENGINE_OPCODE_TAG_COUNT) {
            var leftIndex = RecordLayout.ENGINE_OPCODE_LEFT_TAG_BASE +
                left * RecordLayout.ENGINE_OPCODE_TAG_STRIDE + opcode;
            setOpcodeExecutionCount(heapBase, state, leftIndex,
                opcodeExecutionCount(heapBase, state, leftIndex) + 1);
        }
        if (right >= 0 && right < RecordLayout.ENGINE_OPCODE_TAG_COUNT) {
            var rightIndex = RecordLayout.ENGINE_OPCODE_RIGHT_TAG_BASE +
                right * RecordLayout.ENGINE_OPCODE_TAG_STRIDE + opcode;
            setOpcodeExecutionCount(heapBase, state, rightIndex,
                opcodeExecutionCount(heapBase, state, rightIndex) + 1);
        }
        return 0;
    }

    /* A failed integer attempt must not alter aliased input/destination cells:
     * overflow is evaluated by the ordinary Number arithmetic path. */
    function integerAddSubtractKernel(target, left, right, opcode) {
        var leftValue = valueCellInt32(0, left);
        var rightValue = valueCellInt32(0, right);
        var result = 0;
        var overflow = 0;
        if (opcode === Bytecode.ADD) {
            result = (leftValue + rightValue) | 0;
            overflow = (leftValue ^ result) & (rightValue ^ result);
        } else if (opcode === Bytecode.SUBTRACT) {
            result = (leftValue - rightValue) | 0;
            overflow = (leftValue ^ rightValue) & (leftValue ^ result);
        } else return 0;
        if (overflow < 0) return 0;
        setValueCellInt32(target, result);
        return 1;
    }

    /* Primitive conversion has no guest callbacks or allocation. Preserve
     * destination contents when a reference needs ordinary ToPrimitive. */
    function primitiveCellToInt32Kernel(target, source) {
        var tag = valueCellTag(0, source);
        if (tag === CELL_INT32) {
            if (target !== source) setValueCellInt32(target, valueCellInt32(0, source));
            return 1;
        }
        return nonIntegerCellToInt32Kernel(target, source, tag);
    }

    function nonIntegerCellToInt32Kernel(target, source, tag) {
        var result = 0;
        if (tag === CELL_DOUBLE) result = doubleCellToInt32Kernel(source);
        else if (tag === CELL_TRUE) result = 1;
        else if (tag !== CELL_FALSE && tag !== CELL_NULL &&
                 tag !== CELL_UNDEFINED) return 0;
        setValueCellInt32(target, result);
        return 1;
    }

    /* ES5.1 ToInt32 directly from IEEE-754 words. No x87 rounding-mode change
     * or int64 store: FISTP gives the wrong low word for some values above 2^63. */
    function doubleCellToInt32Kernel(cell) {
        var high = valueCellDoubleHigh(0, cell);
        var exponent = ((high >>> IEEE754_EXPONENT_SHIFT) &
            IEEE754_EXPONENT_VALUE_MASK) - IEEE754_EXPONENT_BIAS;
        if (exponent < 0) return 0;
        if (exponent >= IEEE754_FRACTION_BITS + IEEE754_WORD_BITS) return 0;
        var magnitude = 0;
        if (exponent <= IEEE754_EXPONENT_SHIFT) {
            magnitude = ((high & IEEE754_FRACTION_HIGH_MASK) |
                IEEE754_SIGNIFICAND_HIGH_BIT) >>> (IEEE754_EXPONENT_SHIFT - exponent);
        } else if (exponent < IEEE754_FRACTION_BITS) {
            magnitude = (((high & IEEE754_FRACTION_HIGH_MASK) |
                IEEE754_SIGNIFICAND_HIGH_BIT) << (exponent - IEEE754_EXPONENT_SHIFT)) |
                (valueCellDoubleLow(0, cell) >>> (IEEE754_FRACTION_BITS - exponent));
        } else {
            magnitude = valueCellDoubleLow(0, cell) << (exponent - IEEE754_FRACTION_BITS);
        }
        if (high < 0) return (0 - magnitude) | 0;
        return magnitude | 0;
    }

    /* Match ValueCells.writePrimitiveAt at the standalone builder boundary.
     * Keep -0 and every non-integral/out-of-range/exceptional double intact.
     * Do this once per constant, not on every execution of its users. */
    function canonicalizeNumberCellKernel(cell) {
        if (valueCellTag(0, cell) !== VALUE_TAG_DOUBLE) return 0;
        var high = valueCellDoubleHigh(0, cell);
        var low = valueCellDoubleLow(0, cell);
        var exponent = ((high >>> IEEE754_EXPONENT_SHIFT) &
            IEEE754_EXPONENT_VALUE_MASK) - IEEE754_EXPONENT_BIAS;
        if (exponent < 0) {
            if (high === 0) {
                if (low === 0) {
                    setValueCellInt32(cell, 0);
                    return 1;
                }
            }
            return 0;
        }
        if (exponent >= IEEE754_WORD_BITS) return 0;
        if (exponent === IEEE754_WORD_BITS - 1) {
            if (high >= 0) return 0;
            if ((high & IEEE754_FRACTION_HIGH_MASK) !== 0) return 0;
            if (low !== 0) return 0;
        } else if (exponent <= IEEE754_EXPONENT_SHIFT) {
            if (low !== 0) return 0;
            var fractionalHighMask =
                (1 << (IEEE754_EXPONENT_SHIFT - exponent)) - 1;
            if ((high & fractionalHighMask) !== 0) return 0;
        } else {
            var fractionalLowMask = -1 >>> (exponent - IEEE754_EXPONENT_SHIFT);
            if ((low & fractionalLowMask) !== 0) return 0;
        }
        var integer = doubleCellToInt32Kernel(cell);
        setValueCellInt32(cell, integer);
        return 1;
    }

    function argumentsMappedCellKernel(heapBase, array, index) {
        var environment = arrayReserved(heapBase, array);
        if (environment === 0) return 0;
        if (environment === RecordLayout.ARGUMENTS_UNMAPPED_ENVIRONMENT) return 0;
        var elements = arrayElements(heapBase, array);
        if (index < 0) return 0;
        if (argumentMappingDetachedKernel(heapBase, environment, index) === 1) return 0;
        if (arrayHasOwnElementKernel(heapBase, array, index) === 0) return 0;
        var program = environmentProgram(heapBase, environment);
        if (program === 0) return 0;
        var parameterSlots = programParameterSlots(heapBase, program);
        var parameterCount = integerVectorLength(heapBase, parameterSlots);
        if (index >= parameterCount) return 0;
        var slot = integerVectorValue(heapBase, parameterSlots, index);
        var later = index + 1;
        while (later < parameterCount) {
            if (integerVectorValue(heapBase, parameterSlots, later) === slot) return 0;
            later = later + 1;
        }
        return environmentCellAddress(heapBase, environment, slot);
    }

    function regexpTestKernel(heapBase, intrinsicTarget, registerAddress,
                              intrinsicArgumentsVector, stringSupport,
                              bytecodeAddress, pc, callReceiverIndex) {
        var compactRegexpReceiverIndex = callReceiverIndex;
        var compactRegexpValid = 1;
        if (compactRegexpReceiverIndex < 0) {
            compactRegexpValid = 0;
        }
        var compactRegexpReceiverCell = registerAddress +
            compactRegexpReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, compactRegexpReceiverCell) !==
            RecordLayout.VALUE_TAG_REFERENCE) compactRegexpValid = 0;
        var compactRegexpObject = valueCellReference(
            0, compactRegexpReceiverCell);
        if (compactRegexpValid === 1) {
            if (recordType(heapBase, compactRegexpObject) !==
                RecordLayout.HEAP_TYPE_REGEXP) compactRegexpValid = 0;
        }
        var compactRegexpSourceCell = programArgumentCellKernel(heapBase,
            intrinsicArgumentsVector, registerAddress, 0);
        if (compactRegexpSourceCell === 0) return 0;
        if (valueCellTag(0, compactRegexpSourceCell) !==
            RecordLayout.VALUE_TAG_REFERENCE) compactRegexpValid = 0;
        var compactRegexpSource = valueCellReference(
            0, compactRegexpSourceCell);
        if (compactRegexpValid === 1) {
            if (recordType(heapBase, compactRegexpSource) !==
                RecordLayout.HEAP_TYPE_STRING) compactRegexpValid = 0;
        }
        var compactRegexpPattern = 0;
        if (compactRegexpValid === 1) {
            compactRegexpPattern = regexpPattern(
                heapBase, compactRegexpObject);
            var compactRegexpFlags = regexpFlags(
                heapBase, compactRegexpObject);
            if (stringLength(heapBase,
                compactRegexpFlags) !== 0) compactRegexpValid = 0;
        }
        var compactRegexpClass = -1;
        var compactRegexpCandidate = 0;
        while (compactRegexpCandidate < 5) {
            var compactRegexpSupportCell = heapBase +
                stringSupport + RecordLayout.VECTOR_CELLS +
                (RuntimeSupportLayout.REGEXP_CLASS_BASE +
                 compactRegexpCandidate) * RecordLayout.VALUE_CELL_BYTES;
            var compactRegexpSupportPattern = valueCellReference(
                0, compactRegexpSupportCell);
            var compactRegexpSame = 0;
            if (compactRegexpValid === 1) {
                if (stringLength(heapBase,
                    compactRegexpPattern) === stringLength(
                    heapBase, compactRegexpSupportPattern)) {
                    compactRegexpSame = 1;
                }
            }
            var compactRegexpPatternOffset = 0;
            while (compactRegexpSame === 1) {
                if (compactRegexpPatternOffset >= stringLength(
                    heapBase, compactRegexpPattern)) {
                    compactRegexpSame = 2;
                } else if ((stringCharacterCodeUnit(heapBase,
                    compactRegexpPattern,
                    compactRegexpPatternOffset) & 65535) !==
                    (stringCharacterCodeUnit(heapBase,
                    compactRegexpSupportPattern,
                    compactRegexpPatternOffset) & 65535)) {
                    compactRegexpSame = 0;
                } else compactRegexpPatternOffset =
                    compactRegexpPatternOffset + 1;
            }
            if (compactRegexpSame === 2) {
                compactRegexpClass = compactRegexpCandidate;
                compactRegexpCandidate = 5;
            } else compactRegexpCandidate =
                compactRegexpCandidate + 1;
        }
        if (compactRegexpClass >= 0) {
            var compactRegexpResult = 0;
            var compactRegexpSourceOffset = 0;
            var compactRegexpSourceLength = stringLength(
                heapBase, compactRegexpSource);
            while (compactRegexpSourceOffset <
                   compactRegexpSourceLength) {
                var compactRegexpCharacter =
                    stringCharacterCodeUnit(heapBase,
                        compactRegexpSource,
                        compactRegexpSourceOffset) & 65535;
                var compactRegexpCharacterMatches = 0;
                if (compactRegexpClass === 0) {
                    if (compactRegexpCharacter >= 9) {
                        if (compactRegexpCharacter <= 13) {
                            compactRegexpCharacterMatches = 1;
                        }
                    }
                    if (compactRegexpCharacter === 32) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 160) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 5760) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 6158) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter >= 8192) {
                        if (compactRegexpCharacter <= 8202) {
                            compactRegexpCharacterMatches = 1;
                        }
                    }
                    if (compactRegexpCharacter === 8232) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 8233) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 8239) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 8287) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 12288) {
                        compactRegexpCharacterMatches = 1;
                    } else if (compactRegexpCharacter === 65279) {
                        compactRegexpCharacterMatches = 1;
                    }
                } else {
                    var compactRegexpIsDigit = 0;
                    if (compactRegexpCharacter >= 48) {
                        if (compactRegexpCharacter <= 57) {
                            compactRegexpIsDigit = 1;
                        }
                    }
                    if (compactRegexpClass === 3) {
                        compactRegexpCharacterMatches =
                            compactRegexpIsDigit;
                    } else if (compactRegexpClass === 4) {
                        compactRegexpCharacterMatches =
                            compactRegexpIsDigit;
                        if (compactRegexpCharacter >= 65) {
                            if (compactRegexpCharacter <= 70) {
                                compactRegexpCharacterMatches = 1;
                            }
                        }
                        if (compactRegexpCharacter >= 97) {
                            if (compactRegexpCharacter <= 102) {
                                compactRegexpCharacterMatches = 1;
                            }
                        }
                    } else {
                        if (compactRegexpCharacter >= 65) {
                            if (compactRegexpCharacter <= 90) {
                                compactRegexpCharacterMatches = 1;
                            }
                        }
                        if (compactRegexpCharacter >= 97) {
                            if (compactRegexpCharacter <= 122) {
                                compactRegexpCharacterMatches = 1;
                            }
                        }
                        if (compactRegexpCharacter === 95) {
                            compactRegexpCharacterMatches = 1;
                        } else if (compactRegexpCharacter === 36) {
                            compactRegexpCharacterMatches = 1;
                        }
                        if (compactRegexpClass === 2) {
                            if (compactRegexpIsDigit === 1) {
                                compactRegexpCharacterMatches = 1;
                            }
                        }
                    }
                }
                if (compactRegexpCharacterMatches === 1) {
                    compactRegexpResult = 1;
                    compactRegexpSourceOffset =
                        compactRegexpSourceLength;
                } else compactRegexpSourceOffset =
                    compactRegexpSourceOffset + 1;
            }
            setValueCellTag(0, intrinsicTarget, VALUE_TAG_FALSE + compactRegexpResult);
            return 1;
        }
        if (ENABLE_NATIVE_REGEXP_TEST === 1) {
            var regexpTestReceiverIndex = callReceiverIndex;
            var regexpTestValid = 1;
            if (regexpTestReceiverIndex < 0) regexpTestValid = 0;
            var regexpTestReceiverCell = registerAddress +
                regexpTestReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
            if (load32(regexpTestReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) regexpTestValid = 0;
            var regexpTestObject = load32(
                regexpTestReceiverCell + RecordLayout.VALUE_CELL_LOW);
            if (regexpTestValid === 1) {
                if (recordType(heapBase, regexpTestObject) !==
                    RecordLayout.HEAP_TYPE_REGEXP) regexpTestValid = 0;
            }
            var regexpTestArgumentCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            if (regexpTestArgumentCell === 0) return 0;
            if (load32(regexpTestArgumentCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) regexpTestValid = 0;
            var regexpTestSource = load32(
                regexpTestArgumentCell + RecordLayout.VALUE_CELL_LOW);
            if (regexpTestValid === 1) {
                if (recordType(heapBase, regexpTestSource) !==
                    RecordLayout.HEAP_TYPE_STRING) regexpTestValid = 0;
            }
            var regexpTestPattern = 0;
            var regexpTestFlags = 0;
            if (regexpTestValid === 1) {
                regexpTestPattern = regexpPattern(
                    heapBase, regexpTestObject);
                regexpTestFlags = regexpFlags(
                    heapBase, regexpTestObject);
                if (stringLength(heapBase, regexpTestFlags) !== 0) {
                    regexpTestValid = 0;
                }
            }
            var regexpTestPatternLength = 0;
            if (regexpTestValid === 1) {
                regexpTestPatternLength = stringLength(
                    heapBase, regexpTestPattern);
            }
            var regexpTestSourceLength = 0;
            var regexpTestResult = 1;
            var regexpTestSourceIndex = 0;
            if (regexpTestValid === 1) {
                regexpTestSourceLength = stringLength(
                    heapBase, regexpTestSource);
                if (regexpTestPatternLength === 2) {
                    if ((stringCharacterCodeUnit(heapBase,
                        regexpTestPattern, 0) & 65535) === 92) {
                        if ((stringCharacterCodeUnit(heapBase,
                            regexpTestPattern, 1) & 65535) === 115) {
                            var regexpWhitespaceIndex = 0;
                            var regexpWhitespaceResult = 0;
                            while (regexpWhitespaceIndex <
                                   regexpTestSourceLength) {
                                var regexpWhitespaceCharacter =
                                    stringCharacterCodeUnit(heapBase,
                                    regexpTestSource,
                                    regexpWhitespaceIndex) & 65535;
                                if (regexpWhitespaceCharacter >= 9) {
                                    if (regexpWhitespaceCharacter <=
                                        13) {
                                        regexpWhitespaceResult = 1;
                                    }
                                }
                                if (regexpWhitespaceCharacter === 32) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           160) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           5760) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           6158) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter >=
                                           8192) {
                                    if (regexpWhitespaceCharacter <=
                                        8202) {
                                        regexpWhitespaceResult = 1;
                                    }
                                }
                                if (regexpWhitespaceCharacter ===
                                    8232) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           8233) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           8239) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           8287) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           12288) {
                                    regexpWhitespaceResult = 1;
                                } else if (regexpWhitespaceCharacter ===
                                           65279) {
                                    regexpWhitespaceResult = 1;
                                }
                                if (regexpWhitespaceResult === 1) {
                                    regexpWhitespaceIndex =
                                        regexpTestSourceLength;
                                } else regexpWhitespaceIndex =
                                    regexpWhitespaceIndex + 1;
                            }
                            regexpTestResult = regexpWhitespaceResult;
                            regexpTestSourceIndex =
                                regexpTestSourceLength;
                            regexpTestValid = 2;
                        }
                    }
                }
            }
            if (regexpTestValid === 1) {
                if (regexpTestPatternLength >= 3) {
                    if ((stringCharacterCodeUnit(heapBase,
                        regexpTestPattern, 0) & 65535) === 91) {
                        if ((stringCharacterCodeUnit(heapBase,
                            regexpTestPattern,
                            regexpTestPatternLength - 1) &
                            65535) === 93) {
                            var simpleClassStart = 1;
                            var simpleClassEnd =
                                regexpTestPatternLength - 1;
                            var simpleClassNegated = 0;
                            if ((stringCharacterCodeUnit(heapBase,
                                regexpTestPattern,
                                simpleClassStart) & 65535) === 94) {
                                simpleClassNegated = 1;
                                simpleClassStart = simpleClassStart + 1;
                            }
                            var simpleClassSourceIndex = 0;
                            var simpleClassResult = 0;
                            while (simpleClassSourceIndex <
                                   regexpTestSourceLength) {
                                var simpleClassCharacter =
                                    stringCharacterCodeUnit(heapBase,
                                    regexpTestSource,
                                    simpleClassSourceIndex) & 65535;
                                var simpleClassPatternIndex =
                                    simpleClassStart;
                                var simpleClassMatches = 0;
                                while (simpleClassPatternIndex <
                                       simpleClassEnd) {
                                    var simpleClassLow =
                                        stringCharacterCodeUnit(
                                        heapBase, regexpTestPattern,
                                        simpleClassPatternIndex) &
                                        65535;
                                    var simpleClassHigh = simpleClassLow;
                                    if (simpleClassPatternIndex + 2 <
                                        simpleClassEnd) {
                                        if ((stringCharacterCodeUnit(
                                            heapBase,
                                            regexpTestPattern,
                                            simpleClassPatternIndex +
                                            1) & 65535) === 45) {
                                            simpleClassHigh =
                                                stringCharacterCodeUnit(
                                                heapBase,
                                                regexpTestPattern,
                                                simpleClassPatternIndex +
                                                2) & 65535;
                                            simpleClassPatternIndex =
                                                simpleClassPatternIndex +
                                                2;
                                        }
                                    }
                                    if (simpleClassCharacter >=
                                        simpleClassLow) {
                                        if (simpleClassCharacter <=
                                            simpleClassHigh) {
                                            simpleClassMatches = 1;
                                        }
                                    }
                                    simpleClassPatternIndex =
                                        simpleClassPatternIndex + 1;
                                }
                                if (simpleClassNegated === 1) {
                                    simpleClassMatches =
                                        1 - simpleClassMatches;
                                }
                                if (simpleClassMatches === 1) {
                                    simpleClassResult = 1;
                                    simpleClassSourceIndex =
                                        regexpTestSourceLength;
                                } else simpleClassSourceIndex =
                                    simpleClassSourceIndex + 1;
                            }
                            regexpTestResult = simpleClassResult;
                            regexpTestSourceIndex =
                                regexpTestSourceLength;
                            regexpTestValid = 2;
                        }
                    }
                }
            }
            if (regexpTestValid === 1) {
                if (regexpTestPatternLength < 4) regexpTestValid = 0;
            }
            if (regexpTestValid === 1) {
                if ((stringCharacterCodeUnit(heapBase,
                    regexpTestPattern, 0) & 65535) !== 94) {
                    regexpTestValid = 0;
                }
                if ((stringCharacterCodeUnit(heapBase,
                    regexpTestPattern,
                    regexpTestPatternLength - 1) & 65535) !== 36) {
                    regexpTestValid = 0;
                }
            }
            var regexpTestPatternIndex = 1;
            if (regexpTestValid === 1) {
                regexpTestSourceLength = stringLength(
                    heapBase, regexpTestSource);
            }
            while (regexpTestValid === 1) {
                if (regexpTestPatternIndex >=
                    regexpTestPatternLength - 1) {
                    regexpTestValid = 2;
                } else {
                    if ((stringCharacterCodeUnit(heapBase,
                        regexpTestPattern,
                        regexpTestPatternIndex) & 65535) !== 91) {
                        regexpTestValid = 0;
                    }
                    var regexpClassStart =
                        regexpTestPatternIndex + 1;
                    var regexpClassEnd = regexpClassStart;
                    var regexpClassSearching = 1;
                    while (regexpClassSearching === 1) {
                        if (regexpClassEnd >=
                            regexpTestPatternLength - 1) {
                            regexpClassSearching = 0;
                        } else if ((stringCharacterCodeUnit(heapBase,
                            regexpTestPattern, regexpClassEnd) &
                            65535) === 93) {
                            regexpClassSearching = 0;
                        } else regexpClassEnd = regexpClassEnd + 1;
                    }
                    if (regexpClassEnd <= regexpClassStart) {
                        regexpTestValid = 0;
                    }
                    regexpTestPatternIndex = regexpClassEnd + 1;
                    var regexpClassRepeats = 0;
                    if (regexpTestPatternIndex <
                        regexpTestPatternLength - 1) {
                        if ((stringCharacterCodeUnit(heapBase,
                            regexpTestPattern,
                            regexpTestPatternIndex) & 65535) === 42) {
                            regexpClassRepeats = 1;
                            regexpTestPatternIndex =
                                regexpTestPatternIndex + 1;
                            if (regexpTestPatternIndex !==
                                regexpTestPatternLength - 1) {
                                regexpTestValid = 0;
                            }
                        }
                    }
                    var regexpClassNeedsCharacter = 1;
                    if (regexpClassRepeats === 1) {
                        regexpClassNeedsCharacter = 0;
                    }
                    if (regexpClassNeedsCharacter === 1) {
                        if (regexpTestSourceIndex >=
                            regexpTestSourceLength) {
                            regexpTestResult = 0;
                        }
                    }
                    var regexpClassContinue = 1;
                    while (regexpClassContinue === 1) {
                        if (regexpTestSourceIndex >=
                            regexpTestSourceLength) {
                            regexpClassContinue = 0;
                        } else {
                            var regexpClassCharacter =
                                stringCharacterCodeUnit(heapBase,
                                regexpTestSource,
                                regexpTestSourceIndex) & 65535;
                            var regexpClassNegated = 0;
                            var regexpClassIndex = regexpClassStart;
                            if ((stringCharacterCodeUnit(heapBase,
                                regexpTestPattern,
                                regexpClassIndex) & 65535) === 94) {
                                regexpClassNegated = 1;
                                regexpClassIndex =
                                    regexpClassIndex + 1;
                            }
                            var regexpClassMatches = 0;
                            while (regexpClassIndex < regexpClassEnd) {
                                var regexpClassLow =
                                    stringCharacterCodeUnit(heapBase,
                                    regexpTestPattern,
                                    regexpClassIndex) & 65535;
                                var regexpClassHigh = regexpClassLow;
                                if (regexpClassIndex + 2 <
                                    regexpClassEnd) {
                                    if ((stringCharacterCodeUnit(
                                        heapBase, regexpTestPattern,
                                        regexpClassIndex + 1) &
                                        65535) === 45) {
                                        regexpClassHigh =
                                            stringCharacterCodeUnit(
                                            heapBase,
                                            regexpTestPattern,
                                            regexpClassIndex + 2) &
                                            65535;
                                        regexpClassIndex =
                                            regexpClassIndex + 2;
                                    }
                                }
                                if (regexpClassCharacter >=
                                    regexpClassLow) {
                                    if (regexpClassCharacter <=
                                        regexpClassHigh) {
                                        regexpClassMatches = 1;
                                    }
                                }
                                regexpClassIndex =
                                    regexpClassIndex + 1;
                            }
                            if (regexpClassNegated === 1) {
                                regexpClassMatches =
                                    1 - regexpClassMatches;
                            }
                            if (regexpClassMatches === 1) {
                                regexpTestSourceIndex =
                                    regexpTestSourceIndex + 1;
                                if (regexpClassRepeats === 0) {
                                    regexpClassContinue = 0;
                                }
                            } else {
                                if (regexpClassRepeats === 0) {
                                    regexpTestResult = 0;
                                }
                                regexpClassContinue = 0;
                            }
                        }
                    }
                }
            }
            if (regexpTestValid !== 2) {
                return 0;
            }
            if (regexpTestSourceIndex !== regexpTestSourceLength) {
                regexpTestResult = 0;
            }
            setValueCellTag(0, intrinsicTarget, VALUE_TAG_FALSE + regexpTestResult);
            return 1;
        }
        return 0;
    }

    /* Character reads have no reason to traverse search/replace/case/substring
     * dispatch. Keep integer indexing in integer representation; floating-point
     * indices require ToInteger bounds, not modulo-2^32 wrapping. */
    function stringCharacterIntrinsicKernel(heapBase, state, target, registers,
            argumentsVector, argumentCount, stringSupport, intrinsicId, receiverIndex) {
        if (receiverIndex < 0) return 0;
        var receiver = valueCellAddress(0, registers, receiverIndex);
        if (valueCellTag(0, receiver) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var source = valueCellReference(0, receiver);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) {
            var wrapped = primitiveWrapperValueCellKernel(heapBase, source, stringSupport);
            if (wrapped === 0) return 0;
            if (valueCellTag(0, wrapped) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
            source = valueCellReference(0, wrapped);
            if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        }
        var length = stringLength(heapBase, source);
        var index = 0;
        var outOfRange = 0;
        if (argumentCount > 0) {
            var argument = programArgumentCellKernel(heapBase,
                argumentsVector, registers, 0);
            if (argument === 0) return 0;
            var tag = valueCellTag(0, argument);
            if (tag === VALUE_TAG_INT32) index = valueCellInt32(0, argument);
            else if (tag === VALUE_TAG_DOUBLE) {
                if (equalF64(loadNumberF64(argument + RecordLayout.VALUE_CELL_LOW, tag),
                        loadNumberF64(argument + RecordLayout.VALUE_CELL_LOW, tag)) === 0) {
                    index = 0;
                } else {
                    /* Overflow/infinity map to the native invalid-integer
                     * sentinel, which the range check rejects. Unlike
                     * ToInt32, this cannot wrap a large index back to zero. */
                    index = toNativeI32F64(loadNumberF64(
                        argument + RecordLayout.VALUE_CELL_LOW, tag));
                }
            } else return 0;
        }
        if (index < 0 || index >= length) outOfRange = 1;
        if (intrinsicId === NativeIntrinsics.STRING_CHAR_CODE_AT) {
            if (outOfRange) setValueCellDoubleBits(target, 0, IEEE754_QUIET_NAN_HIGH);
            else setValueCellInt32(target, stringCharacterCodeUnit(heapBase, source, index) & 65535);
            return 1;
        }
        var supportIndex = STRING_SUPPORT_EMPTY;
        if (outOfRange === 0) {
            var code = stringCharacterCodeUnit(heapBase, source, index) & 65535;
            if (code <= 255) supportIndex = STRING_SUPPORT_ASCII_BASE + code;
            else {
                var bytes = (STRING_CHARS + RecordLayout.STRING_CODE_UNIT_BYTES +
                    RecordLayout.RECORD_ALIGNMENT - 1) & (0 - RecordLayout.RECORD_ALIGNMENT);
                if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
                var result = engineHeapBump(heapBase, state);
                setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
                setRecordSize(heapBase, result, bytes);
                setRecordMark(heapBase, result, 0);
                setRecordFlags(heapBase, result, 0);
                setStringLength(heapBase, result, 1);
                initializeUnhashedStringKernel(heapBase, result);
                setStringCharacterByte(heapBase, result, 0, code & 255);
                setStringCharacterByte(heapBase, result, 1, code >>> 8);
                var padding = RecordLayout.STRING_CODE_UNIT_BYTES;
                while (padding < bytes - STRING_CHARS) {
                    setStringCharacterByte(heapBase, result, padding, 0);
                    padding = padding + 1;
                }
                setEngineHeapBump(heapBase, state, result + bytes);
                setValueCellReference(target, result);
                return 1;
            }
        }
        setValueCellReference(target, valueCellReference(0,
            vectorCellAddress(heapBase, stringSupport, supportIndex)));
        return 1;
    }

    function stringIntrinsicKernel(heapBase, state, intrinsicTarget,
                                   registerAddress, intrinsicArgumentsVector,
                                   intrinsicArgumentCount, stringSupport,
                                   arrayPrototype, bytecodeAddress, pc,
                                   intrinsicId, platformServices,
                                   callReceiverIndex) {
        if (intrinsicId === NativeIntrinsics.STRING_CHAR_AT ||
                intrinsicId === NativeIntrinsics.STRING_CHAR_CODE_AT) {
            return stringCharacterIntrinsicKernel(heapBase, state, intrinsicTarget,
                registerAddress, intrinsicArgumentsVector, intrinsicArgumentCount,
                stringSupport, intrinsicId, callReceiverIndex);
        }
        var intrinsicHandled = 0;
    var isCaseConversion = 0;
    if (intrinsicId === NativeIntrinsics.STRING_TO_UPPER_CASE) isCaseConversion = 1;
    else if (intrinsicId === NativeIntrinsics.STRING_TO_LOWER_CASE) isCaseConversion = 1;
    if (isCaseConversion === 1) {
        var caseReceiverIndex = callReceiverIndex;
        if (caseReceiverIndex < 0) return 0;
        var caseReceiverCell = registerAddress +
            caseReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, caseReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            return 0;
        }
        var caseSource = valueCellReference(0, caseReceiverCell);
        if (recordType(heapBase, caseSource) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var caseLength = stringLength(heapBase, caseSource);
        if (caseLength === 0) {
            copyValueCell(intrinsicTarget, caseReceiverCell);
            return 1;
        }
        var caseIndex = 0;
        while (caseIndex < caseLength) {
            if ((stringCharacterCodeUnit(
                    heapBase, caseSource, caseIndex) & 65535) > 127) {
                return 0;
            }
            caseIndex = caseIndex + 1;
        }
        var caseBytes = (STRING_CHARS + caseLength * 2 + 7) & -8;
        if (reserveNativeAllocationKernel(
                heapBase, state, caseBytes) === 0) return 0;
        var caseResult = engineHeapBump(heapBase, state);
        if (caseResult + caseBytes > engineHeapLimit(heapBase, state)) {
            return 0;
        }
        setRecordType(heapBase, caseResult, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, caseResult, caseBytes);
        setRecordMark(heapBase, caseResult, 0);
        setRecordFlags(heapBase, caseResult, 0);
        setStringLength(heapBase, caseResult, caseLength);
        var caseFirst = ASCII_LOWER_A;
        var caseLast = ASCII_LOWER_Z;
        var caseDelta = ASCII_UPPER_A - ASCII_LOWER_A;
        if (intrinsicId === NativeIntrinsics.STRING_TO_LOWER_CASE) {
            caseFirst = ASCII_UPPER_A;
            caseLast = ASCII_UPPER_A + ASCII_LOWER_Z - ASCII_LOWER_A;
            caseDelta = ASCII_LOWER_A - ASCII_UPPER_A;
        }
        caseIndex = 0;
        while (caseIndex < caseLength) {
            var caseCharacter = stringCharacterCodeUnit(
                heapBase, caseSource, caseIndex) & 65535;
            if (caseCharacter >= caseFirst) {
                if (caseCharacter <= caseLast) {
                    caseCharacter = caseCharacter + caseDelta;
                }
            }
            setStringCharacterByte(
                heapBase, caseResult, caseIndex * 2,
                caseCharacter & 255);
            setStringCharacterByte(
                heapBase, caseResult, caseIndex * 2 + 1,
                (caseCharacter >>> 8) & 255);
            caseIndex = caseIndex + 1;
        }
        initializeUnhashedStringKernel(heapBase, caseResult);
        setEngineHeapBump(heapBase, state, caseResult + caseBytes);
        setValueCellReference(intrinsicTarget, caseResult);
        return 1;
    }
    if (intrinsicId === NativeIntrinsics.STRING_VALUE_OF) {
        var valueReceiverIndex = callReceiverIndex;
        if (valueReceiverIndex < 0) return 0;
        var valueReceiverCell = registerAddress +
            valueReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, valueReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            return 0;
        }
        var valueReceiver = valueCellReference(0, valueReceiverCell);
        if (recordType(heapBase, valueReceiver) === RecordLayout.HEAP_TYPE_STRING) {
            copyValueCell(intrinsicTarget, valueReceiverCell);
            return 1;
        }
        var wrapperCell = primitiveWrapperValueCellKernel(
            heapBase, valueReceiver, stringSupport);
        if (wrapperCell === 0) return 0;
        if (valueCellTag(0, wrapperCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        if (recordType(heapBase, valueCellReference(0, wrapperCell)) !==
                RecordLayout.HEAP_TYPE_STRING) return 0;
        copyValueCell(intrinsicTarget, wrapperCell);
        return 1;
    }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.STRING_INDEX_OF) {
        var indexOfReceiverIndex = callReceiverIndex;
        var indexOfValid = 1;
        if (indexOfReceiverIndex < 0) indexOfValid = 0;
        var indexOfReceiverCell = registerAddress +
            indexOfReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (load32(indexOfReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            indexOfValid = 0;
        }
        var indexOfSource = load32(
            indexOfReceiverCell + RecordLayout.VALUE_CELL_LOW);
        if (indexOfValid === 1) {
            if (recordType(heapBase, indexOfSource) !==
                RecordLayout.HEAP_TYPE_STRING) indexOfValid = 0;
        }
        var indexOfSearchCell = programArgumentCellKernel(heapBase,
            intrinsicArgumentsVector, registerAddress, 0);
        if (indexOfSearchCell === 0) return 0;
        if (load32(indexOfSearchCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            indexOfValid = 0;
        }
        var indexOfSearch = load32(
            indexOfSearchCell + RecordLayout.VALUE_CELL_LOW);
        if (indexOfValid === 1) {
            if (recordType(heapBase, indexOfSearch) !==
                RecordLayout.HEAP_TYPE_STRING) indexOfValid = 0;
        }
        var indexOfStart = 0;
        if (intrinsicArgumentCount > 1) {
            var indexOfStartCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 1);
            if (indexOfStartCell === 0) return 0;
            var indexOfStartTag = load32(indexOfStartCell);
            if (indexOfStartTag !== VALUE_TAG_INT32) {
                if (indexOfStartTag !== VALUE_TAG_DOUBLE) {
                    indexOfValid = 0;
                }
            }
            if (indexOfValid === 1) {
                indexOfStart = toInt32F64(loadNumberF64(
                    indexOfStartCell + RecordLayout.VALUE_CELL_LOW,
                    indexOfStartTag));
                setEngineScratchLeft(heapBase, state, indexOfStart);
                if (equalF64(loadNumberF64(
                    indexOfStartCell + RecordLayout.VALUE_CELL_LOW,
                    indexOfStartTag), loadI32F64(
                    engineScratchLeftAddress(heapBase, state))) === 0) {
                    indexOfValid = 0;
                }
            }
        }
        if (indexOfValid === 0) {
            return 0;
        }
        var indexOfSourceLength = stringLength(
            heapBase, indexOfSource);
        var indexOfSearchLength = stringLength(
            heapBase, indexOfSearch);
        if (indexOfStart < 0) indexOfStart = 0;
        if (indexOfStart > indexOfSourceLength) {
            indexOfStart = indexOfSourceLength;
        }
        var indexOfResult = -1;
        var indexOfCandidate = indexOfStart;
        while (indexOfCandidate <= indexOfSourceLength -
               indexOfSearchLength) {
            var indexOfMatches = 1;
            var indexOfCharacter = 0;
            while (indexOfCharacter < indexOfSearchLength) {
                if ((stringCharacterCodeUnit(heapBase,
                    indexOfSource, indexOfCandidate +
                    indexOfCharacter) & 65535) !==
                    (stringCharacterCodeUnit(heapBase,
                    indexOfSearch, indexOfCharacter) & 65535)) {
                    indexOfMatches = 0;
                    indexOfCharacter = indexOfSearchLength;
                } else indexOfCharacter = indexOfCharacter + 1;
            }
            if (indexOfMatches === 1) {
                indexOfResult = indexOfCandidate;
                indexOfCandidate = indexOfSourceLength + 1;
            } else indexOfCandidate = indexOfCandidate + 1;
        }
        setValueCellInt32(intrinsicTarget, indexOfResult);
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.STRING_LAST_INDEX_OF) {
        var lastIndexReceiverIndex = callReceiverIndex;
        var lastIndexValid = 1;
        if (lastIndexReceiverIndex < 0) lastIndexValid = 0;
        var lastIndexReceiverCell = registerAddress +
            lastIndexReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, lastIndexReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) lastIndexValid = 0;
        var lastIndexSource = valueCellReference(0, lastIndexReceiverCell);
        if (lastIndexValid === 1) {
            if (recordType(heapBase, lastIndexSource) !== RecordLayout.HEAP_TYPE_STRING) {
                lastIndexValid = 0;
            }
        }
        var lastIndexSearchCell = programArgumentCellKernel(heapBase,
            intrinsicArgumentsVector, registerAddress, 0);
        if (lastIndexSearchCell === 0) return 0;
        if (valueCellTag(0, lastIndexSearchCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) lastIndexValid = 0;
        var lastIndexSearch = valueCellReference(0, lastIndexSearchCell);
        if (lastIndexValid === 1) {
            if (recordType(heapBase, lastIndexSearch) !== RecordLayout.HEAP_TYPE_STRING) {
                lastIndexValid = 0;
            }
        }
        var lastIndexSourceLength = 0;
        if (lastIndexValid === 1) {
            lastIndexSourceLength = stringLength(heapBase, lastIndexSource);
        }
        var lastIndexPosition = lastIndexSourceLength;
        if (intrinsicArgumentCount > 1) {
            var lastIndexPositionCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 1);
            if (lastIndexPositionCell === 0) return 0;
            var lastIndexPositionTag = valueCellTag(
                0, lastIndexPositionCell);
            if (lastIndexPositionTag === VALUE_TAG_UNDEFINED) {
                lastIndexPosition = lastIndexSourceLength;
            } else if (lastIndexPositionTag === VALUE_TAG_INT32) {
                lastIndexPosition = valueCellInt32(0, lastIndexPositionCell);
            } else if (lastIndexPositionTag === VALUE_TAG_DOUBLE) {
                lastIndexPosition = toInt32F64(loadNumberF64(
                    lastIndexPositionCell + RecordLayout.VALUE_CELL_LOW,
                    lastIndexPositionTag));
                setEngineScratchLeft(heapBase, state, lastIndexPosition);
                if (equalF64(loadNumberF64(
                    lastIndexPositionCell + RecordLayout.VALUE_CELL_LOW,
                    lastIndexPositionTag), loadI32F64(
                    engineScratchLeftAddress(heapBase, state))) === 0) {
                    lastIndexValid = 0;
                }
            } else lastIndexValid = 0;
        }
        if (lastIndexValid === 0) return 0;
        var lastIndexSearchLength = stringLength(
            heapBase, lastIndexSearch);
        if (lastIndexPosition > lastIndexSourceLength -
                lastIndexSearchLength) {
            lastIndexPosition = lastIndexSourceLength -
                lastIndexSearchLength;
        }
        var lastIndexResult = -1;
        var lastIndexCandidate = lastIndexPosition;
        while (lastIndexCandidate >= 0) {
            var lastIndexMatches = 1;
            var lastIndexCharacter = 0;
            while (lastIndexCharacter < lastIndexSearchLength) {
                if ((stringCharacterCodeUnit(heapBase, lastIndexSource,
                        lastIndexCandidate + lastIndexCharacter) & 65535) !==
                    (stringCharacterCodeUnit(heapBase, lastIndexSearch,
                        lastIndexCharacter) & 65535)) {
                    lastIndexMatches = 0;
                    lastIndexCharacter = lastIndexSearchLength;
                } else lastIndexCharacter = lastIndexCharacter + 1;
            }
            if (lastIndexMatches === 1) {
                lastIndexResult = lastIndexCandidate;
                lastIndexCandidate = -1;
            } else lastIndexCandidate = lastIndexCandidate - 1;
        }
        setValueCellInt32(intrinsicTarget, lastIndexResult);
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.STRING_SPLIT) {
        var splitReceiverIndex = callReceiverIndex;
        var splitValid = 1;
        if (splitReceiverIndex < 0) splitValid = 0;
        var splitReceiverCell = registerAddress +
            splitReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, splitReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            splitValid = 0;
        }
        var splitSource = valueCellReference(0, splitReceiverCell);
        if (splitValid === 1) {
            if (recordType(heapBase, splitSource) !== RecordLayout.HEAP_TYPE_STRING) {
                splitValid = 0;
            }
        }
        var splitSourceLength = 0;
        if (splitValid === 1) {
            splitSourceLength = stringLength(heapBase, splitSource);
        }
        var splitSeparator = 0;
        var splitSeparatorLength = 0;
        if (intrinsicArgumentCount > 0) {
            var splitSeparatorCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            if (splitSeparatorCell === 0) return 0;
            if (valueCellTag(0, splitSeparatorCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) splitValid = 0;
            splitSeparator = valueCellReference(0, splitSeparatorCell);
            if (splitValid === 1) {
                if (recordType(heapBase, splitSeparator) !==
                        RecordLayout.HEAP_TYPE_STRING) splitValid = 0;
                else splitSeparatorLength = stringLength(
                    heapBase, splitSeparator);
            }
        }
        var splitLimit = splitSourceLength + 1;
        if (splitSeparatorLength === 0) {
            if (intrinsicArgumentCount > 0) splitLimit = splitSourceLength;
        }
        if (intrinsicArgumentCount > 1) {
            var splitLimitCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 1);
            if (splitLimitCell === 0) return 0;
            var splitLimitTag = valueCellTag(0, splitLimitCell);
            if (splitLimitTag === VALUE_TAG_INT32) {
                splitLimit = valueCellInt32(0, splitLimitCell);
                if (splitLimit < 0) splitLimit = splitSourceLength + 1;
            } else if (splitLimitTag === VALUE_TAG_DOUBLE) {
                splitLimit = toInt32F64(loadNumberF64(
                    splitLimitCell + RecordLayout.VALUE_CELL_LOW, splitLimitTag));
                setEngineScratchLeft(heapBase, state, splitLimit);
                if (equalF64(loadNumberF64(
                        splitLimitCell + RecordLayout.VALUE_CELL_LOW, splitLimitTag),
                        loadI32F64(engineScratchLeftAddress(
                            heapBase, state))) === 0) splitValid = 0;
                if (splitLimit < 0) splitLimit = splitSourceLength + 1;
            } else splitValid = 0;
            if (splitLimit > splitSourceLength + 1) {
                splitLimit = splitSourceLength + 1;
            }
        }
        if (splitLimit < 0) splitLimit = 0;
        var splitCount = 0;
        if (splitValid === 1) {
            if (splitLimit === 0) splitCount = 0;
            else if (intrinsicArgumentCount === 0) splitCount = 1;
            else if (splitSeparatorLength === 0) {
                splitCount = splitSourceLength;
                if (splitCount > splitLimit) splitCount = splitLimit;
            } else {
                splitCount = 1;
                var splitMeasurePosition = 0;
                var splitMeasuring = 1;
                while (splitMeasuring === 1) {
                    if (splitMeasurePosition > splitSourceLength -
                            splitSeparatorLength) splitMeasuring = 0;
                    if (splitCount >= splitLimit) splitMeasuring = 0;
                    if (splitMeasuring === 1) {
                    var splitMeasureMatches = 1;
                    var splitMeasureCharacter = 0;
                    while (splitMeasureCharacter < splitSeparatorLength) {
                        if ((stringCharacterCodeUnit(heapBase, splitSource,
                                splitMeasurePosition + splitMeasureCharacter) &
                                65535) !==
                            (stringCharacterCodeUnit(heapBase, splitSeparator,
                                splitMeasureCharacter) & 65535)) {
                            splitMeasureMatches = 0;
                            splitMeasureCharacter = splitSeparatorLength;
                        } else splitMeasureCharacter =
                            splitMeasureCharacter + 1;
                    }
                    if (splitMeasureMatches === 1) {
                        splitCount = splitCount + 1;
                        splitMeasurePosition = splitMeasurePosition +
                            splitSeparatorLength;
                    } else splitMeasurePosition = splitMeasurePosition + 1;
                    }
                }
            }
        }
        if (splitValid === 0) return 0;
        if (allocateArrayKernel(heapBase, state, intrinsicTarget,
                splitCount, arrayPrototype) === 0) return 0;
        var splitArray = valueCellReference(0, intrinsicTarget);
        var splitVector = arrayElements(heapBase, splitArray);
        var splitPartStart = 0;
        var splitPartIndex = 0;
        while (splitPartIndex < splitCount) {
            var splitPartEnd = splitSourceLength;
            if (intrinsicArgumentCount > 0) {
                if (splitSeparatorLength === 0) {
                    splitPartEnd = splitPartStart + 1;
                } else if (splitPartIndex + 1 < splitCount) {
                    var splitFindPosition = splitPartStart;
                    var splitFound = 0;
                    var splitFinding = 1;
                    while (splitFinding === 1) {
                        if (splitFindPosition > splitSourceLength -
                                splitSeparatorLength) splitFinding = 0;
                        if (splitFound !== 0) splitFinding = 0;
                        if (splitFinding === 1) {
                        var splitFindMatches = 1;
                        var splitFindCharacter = 0;
                        while (splitFindCharacter < splitSeparatorLength) {
                            if ((stringCharacterCodeUnit(heapBase, splitSource,
                                    splitFindPosition + splitFindCharacter) &
                                    65535) !==
                                (stringCharacterCodeUnit(heapBase,
                                    splitSeparator, splitFindCharacter) &
                                    65535)) {
                                splitFindMatches = 0;
                                splitFindCharacter = splitSeparatorLength;
                            } else splitFindCharacter =
                                splitFindCharacter + 1;
                        }
                        if (splitFindMatches === 1) {
                            splitPartEnd = splitFindPosition;
                            splitFound = 1;
                        } else splitFindPosition = splitFindPosition + 1;
                        }
                    }
                }
            }
            var splitPartLength = splitPartEnd - splitPartStart;
            var splitPart = valueCellReference(0, vectorCellAddress(
                heapBase, stringSupport, STRING_SUPPORT_EMPTY));
            if (splitPartLength > 0) {
                var splitPartBytes = (STRING_CHARS + splitPartLength * 2 + 7) &
                    -8;
                if (reserveNativeAllocationKernel(
                        heapBase, state, splitPartBytes) === 0) return 0;
                splitPart = engineHeapBump(heapBase, state);
                if (splitPart + splitPartBytes >
                        engineHeapLimit(heapBase, state)) return 0;
                setRecordType(heapBase, splitPart, RecordLayout.HEAP_TYPE_STRING);
                setRecordSize(heapBase, splitPart, splitPartBytes);
                setRecordMark(heapBase, splitPart, 0);
                setRecordFlags(heapBase, splitPart, 0);
                setStringLength(heapBase, splitPart, splitPartLength);
                var splitPartCharacter = 0;
                while (splitPartCharacter < splitPartLength) {
                    var splitPartCode = stringCharacterCodeUnit(
                        heapBase, splitSource,
                        splitPartStart + splitPartCharacter) & 65535;
                    setStringCharacterByte(heapBase, splitPart,
                        splitPartCharacter * 2, splitPartCode & 255);
                    setStringCharacterByte(heapBase, splitPart,
                        splitPartCharacter * 2 + 1,
                        (splitPartCode >>> 8) & 255);
                    splitPartCharacter = splitPartCharacter + 1;
                }
                initializeUnhashedStringKernel(heapBase, splitPart);
                setEngineHeapBump(heapBase, state,
                    splitPart + splitPartBytes);
            }
            setValueCellReference(vectorCellAddress(
                heapBase, splitVector, splitPartIndex), splitPart);
            if (intrinsicArgumentCount > 0) {
                splitPartStart = splitPartEnd;
                if (splitSeparatorLength !== 0) {
                    splitPartStart = splitPartStart + splitSeparatorLength;
                }
            } else splitPartStart = splitSourceLength;
            splitPartIndex = splitPartIndex + 1;
        }
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    if (intrinsicId === NativeIntrinsics.STRING_FROM_CHAR_CODE) {
        setEngineCallRejectReason(
            heapBase, state, CALL_REJECT_FROM_CHAR_CODE_UNCLASSIFIED);
        var fromCharCodeValid = 1;
        var fromCharCodeResult = 0;
        var fromCharCodeConvertedArgument = 0;
        if (intrinsicArgumentCount === 1) {
            var fromCharCodeSingleCell = programArgumentCellKernel(heapBase,
                intrinsicArgumentsVector, registerAddress, 0);
            if (fromCharCodeSingleCell !== 0) {
                if (valueCellTag(0, fromCharCodeSingleCell) ===
                        RecordLayout.VALUE_TAG_REFERENCE) {
                    if (recordType(heapBase,
                            valueCellReference(0,
                                fromCharCodeSingleCell)) ===
                            RecordLayout.HEAP_TYPE_STRING) {
                        fromCharCodeConvertedArgument = dateIntrinsicKernel(
                            heapBase, state, intrinsicTarget, registerAddress,
                            -1, NativeIntrinsics.NUMBER_CONSTRUCTOR, stringSupport,
                            intrinsicArgumentsVector, platformServices);
                    }
                }
            }
        }
        if (intrinsicArgumentCount === 0) {
            var fromCharCodeEmptyCell = heapBase + stringSupport +
                RecordLayout.VECTOR_CELLS + STRING_SUPPORT_EMPTY *
                RecordLayout.VALUE_CELL_BYTES;
            fromCharCodeResult = valueCellReference(
                0, fromCharCodeEmptyCell);
        } else {
            var fromCharCodeBytes = (STRING_CHARS +
                intrinsicArgumentCount * 2 + 7) & -8;
            if (reserveNativeAllocationKernel(
                    heapBase, state,
                    fromCharCodeBytes) === 0) {
                fromCharCodeValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
            }
            fromCharCodeResult = engineHeapBump(heapBase, state);
            if (fromCharCodeResult + fromCharCodeBytes >
                engineHeapLimit(heapBase, state)) {
                fromCharCodeValid = 0;
                setEngineCallRejectReason(
                    heapBase, state, CALL_REJECT_HEAP_SPACE);
            }
            if (fromCharCodeValid === 1) {
                setRecordType(heapBase, fromCharCodeResult,
                              RecordLayout.HEAP_TYPE_STRING);
                setRecordSize(heapBase, fromCharCodeResult,
                              fromCharCodeBytes);
                setRecordMark(heapBase, fromCharCodeResult, 0);
                setRecordFlags(heapBase, fromCharCodeResult, 0);
                setStringLength(heapBase, fromCharCodeResult,
                                intrinsicArgumentCount);
                var fromCharCodeIndex = 0;
                while (fromCharCodeIndex <
                       intrinsicArgumentCount) {
                    var fromCharCodeValueCell = programArgumentCellKernel(heapBase,
                        intrinsicArgumentsVector, registerAddress, fromCharCodeIndex);
                    if (fromCharCodeValueCell === 0) {
                        setEngineCallRejectReason(heapBase, state,
                            CALL_REJECT_ARGUMENT_REGISTER);
                        return 0;
                    }
                    if (fromCharCodeConvertedArgument === 1) {
                        fromCharCodeValueCell = intrinsicTarget;
                    }
                    var fromCharCodeTag = valueCellTag(
                        0, fromCharCodeValueCell);
                    var fromCharCodeValue = 0;
                    if (fromCharCodeValid === 1) {
                        if (fromCharCodeTag === VALUE_TAG_INT32) {
                            fromCharCodeValue = valueCellInt32(
                                0, fromCharCodeValueCell) & 65535;
                        } else if (fromCharCodeTag === VALUE_TAG_DOUBLE) {
                            fromCharCodeValue = toInt32F64(loadF64(
                                fromCharCodeValueCell + RecordLayout.VALUE_CELL_LOW)) &
                                65535;
                        } else if (fromCharCodeTag === VALUE_TAG_TRUE) {
                            fromCharCodeValue = 1;
                        } else if (fromCharCodeTag === VALUE_TAG_FALSE) {
                            fromCharCodeValue = 0;
                        } else if (fromCharCodeTag === VALUE_TAG_NULL) {
                            fromCharCodeValue = 0;
                        } else if (fromCharCodeTag === VALUE_TAG_UNDEFINED) {
                            /* ToUint16(NaN) is zero. */
                            fromCharCodeValue = 0;
                        } else {
                            fromCharCodeValid = 0;
                            setEngineCallRejectReason(
                                heapBase, state,
                                CALL_DIAGNOSTIC_ARGUMENT_VALUE_TAG_BASE +
                                fromCharCodeTag);
                        }
                    }
                    if (fromCharCodeValid === 1) {
                        setStringCharacterByte(heapBase,
                            fromCharCodeResult,
                            fromCharCodeIndex * 2,
                            fromCharCodeValue & 255);
                        setStringCharacterByte(heapBase,
                            fromCharCodeResult,
                            fromCharCodeIndex * 2 + 1,
                            (fromCharCodeValue >>> 8) & 255);
                    }
                    fromCharCodeIndex = fromCharCodeIndex + 1;
                }
                if (fromCharCodeValid === 1) {
                    initializeUnhashedStringKernel(heapBase, fromCharCodeResult);
                    setEngineHeapBump(heapBase, state,
                        fromCharCodeResult +
                        fromCharCodeBytes);
                }
            }
        }
        if (fromCharCodeValid === 0) {
            if (engineCallRejectReason(heapBase, state) ===
                    CALL_REJECT_FROM_CHAR_CODE_UNCLASSIFIED) {
                setEngineCallRejectReason(
                    heapBase, state,
                    CALL_REJECT_FROM_CHAR_CODE_INVALID_RESULT);
            }
            return 0;
        }
        setValueCellReference(intrinsicTarget, fromCharCodeResult);
        setEngineCallRejectReason(
            heapBase, state, CALL_DIAGNOSTIC_FROM_CHAR_CODE_COMPLETE);
        return 1;
    }
    }
    if (intrinsicHandled === 0) {
    var isSubstringIntrinsic = 0;
    if (intrinsicId === NativeIntrinsics.STRING_SUBSTR) {
        isSubstringIntrinsic = 1;
    } else if (intrinsicId === NativeIntrinsics.STRING_SUBSTRING) {
        isSubstringIntrinsic = 1;
    }
    if (isSubstringIntrinsic === 1) {
        var substrReceiverIndex = callReceiverIndex;
        var substrValid = 1;
        if (substrReceiverIndex < 0) substrValid = 0;
        var substrReceiverCell = registerAddress +
            substrReceiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (load32(substrReceiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) {
            substrValid = 0;
        }
        var substrSource = load32(
            substrReceiverCell + RecordLayout.VALUE_CELL_LOW);
        if (substrValid === 1) {
            if (recordType(heapBase, substrSource) !==
                RecordLayout.HEAP_TYPE_STRING) substrValid = 0;
        }
        var substrSourceLength = 0;
        if (substrValid === 1) {
            substrSourceLength = stringLength(
                heapBase, substrSource);
        }
        var substrStart = 0;
        var substrLength = substrSourceLength;
        var substringMode = 0;
        if (intrinsicId === NativeIntrinsics.STRING_SUBSTRING) {
            substringMode = 1;
        }
        var substrArgumentIndex = 0;
        while (substrArgumentIndex < intrinsicArgumentCount) {
            if (substrArgumentIndex < 2) {
                var substrValueCell = programArgumentCellKernel(heapBase,
                    intrinsicArgumentsVector, registerAddress, substrArgumentIndex);
                if (substrValueCell === 0) return 0;
                var substrValueTag = load32(substrValueCell);
                if (substrValueTag !== VALUE_TAG_INT32) {
                    if (substrValueTag !== VALUE_TAG_DOUBLE) {
                        substrValid = 0;
                    }
                }
                var substrValue = 0;
                if (substrValid === 1) {
                    substrValue = toInt32F64(loadNumberF64(
                        substrValueCell + RecordLayout.VALUE_CELL_LOW,
                        substrValueTag));
                    setEngineScratchLeft(heapBase, state, substrValue);
                    if (equalF64(loadNumberF64(
                        substrValueCell + RecordLayout.VALUE_CELL_LOW,
                        substrValueTag), loadI32F64(
                        engineScratchLeftAddress(heapBase, state))) === 0) {
                        substrValid = 0;
                    }
                }
                if (substrArgumentIndex === 0) {
                    substrStart = substrValue;
                } else substrLength = substrValue;
            }
            substrArgumentIndex = substrArgumentIndex + 1;
        }
        if (substrValid === 1) {
            if (substringMode === 1) {
                if (substrStart < 0) substrStart = 0;
                else if (substrStart > substrSourceLength) {
                    substrStart = substrSourceLength;
                }
                var substringEnd = substrLength;
                if (substringEnd < 0) substringEnd = 0;
                else if (substringEnd > substrSourceLength) {
                    substringEnd = substrSourceLength;
                }
                if (substringEnd < substrStart) {
                    var substringSwap = substrStart;
                    substrStart = substringEnd;
                    substringEnd = substringSwap;
                }
                substrLength = substringEnd - substrStart;
            } else {
                if (substrStart < 0) {
                    substrStart = substrSourceLength + substrStart;
                    if (substrStart < 0) substrStart = 0;
                } else if (substrStart > substrSourceLength) {
                    substrStart = substrSourceLength;
                }
                if (substrLength < 0) substrLength = 0;
                if (substrLength >
                    substrSourceLength - substrStart) {
                    substrLength = substrSourceLength -
                                   substrStart;
                }
            }
        }
        if (substrValid === 0) {
            return 0;
        }
        var substrResultAddress = 0;
        if (substrLength === 0) {
            var substrEmptyCell = heapBase + stringSupport +
                RecordLayout.VECTOR_CELLS + STRING_SUPPORT_EMPTY *
                RecordLayout.VALUE_CELL_BYTES;
            substrResultAddress = load32(
                substrEmptyCell + RecordLayout.VALUE_CELL_LOW);
        } else if (substrStart === 0) {
            if (substrLength === substrSourceLength) {
                substrResultAddress = substrSource;
            }
        }
        if (substrResultAddress === 0) {
            substrResultAddress = allocateStringSliceKernel(
                heapBase, state, substrSource, substrStart, substrLength);
            if (substrResultAddress === 0) return 0;
        }
        setValueCellReference(intrinsicTarget, substrResultAddress);
        return 1;
    }
    }
        return 0;
    }

    function stringReplaceKernel(heapBase, state, intrinsicTarget,
                                 replaceReceiverCell, registerAddress,
                                 intrinsicArgumentsVector) {
        var replaceValid = 1;
        var replaceAllocationFailed = 0;
        if (replaceReceiverCell === 0) replaceValid = 0;
        if (replaceValid === 1) {
            if (valueCellTag(0, replaceReceiverCell) !==
                RecordLayout.VALUE_TAG_REFERENCE) replaceValid = 0;
        }
        var replaceSource = 0;
        if (replaceValid === 1) {
            replaceSource = valueCellReference(0, replaceReceiverCell);
            if (recordType(heapBase, replaceSource) !== RecordLayout.HEAP_TYPE_STRING) {
                replaceValid = 0;
            }
        }
        var replaceSearchCell = programArgumentCellKernel(heapBase,
            intrinsicArgumentsVector, registerAddress, 0);
        var replaceValueCell = programArgumentCellKernel(heapBase,
            intrinsicArgumentsVector, registerAddress, 1);
        if (replaceSearchCell === 0 || replaceValueCell === 0) return 0;
        if (valueCellTag(0, replaceSearchCell) !==
            RecordLayout.VALUE_TAG_REFERENCE) replaceValid = 0;
        if (valueCellTag(0, replaceValueCell) !==
            RecordLayout.VALUE_TAG_REFERENCE) replaceValid = 0;
        var replaceSearch = valueCellReference(
            0, replaceSearchCell);
        var replaceValue = valueCellReference(
            0, replaceValueCell);
        if (replaceValid === 1) {
            if (recordType(heapBase, replaceSearch) !==
                RecordLayout.HEAP_TYPE_REGEXP) replaceValid = 0;
            if (recordType(heapBase, replaceValue) !==
                RecordLayout.HEAP_TYPE_STRING) replaceValid = 0;
        }
        var replacePattern = 0;
        var replaceCharacter = 0;
        if (replaceValid === 1) {
            replacePattern = regexpPattern(
                heapBase, replaceSearch);
            var replaceFlags = regexpFlags(
                heapBase, replaceSearch);
            if (stringLength(heapBase, replaceFlags) !== 1) {
                replaceValid = 0;
            } else if ((stringCharacterCodeUnit(heapBase,
                replaceFlags, 0) & 65535) !== 103) {
                replaceValid = 0;
            }
            var replacePatternLength = stringLength(
                heapBase, replacePattern);
            if (replacePatternLength === 1) {
                replaceCharacter = stringCharacterCodeUnit(
                    heapBase, replacePattern, 0) & 65535;
            } else if (replacePatternLength === 2) {
                if ((stringCharacterCodeUnit(heapBase,
                    replacePattern, 0) & 65535) !==
                    ASCII_BACKSLASH) {
                    replaceValid = 0;
                } else {
                    replaceCharacter = stringCharacterCodeUnit(
                        heapBase, replacePattern, 1) & 65535;
                    /* Letter, digit, and underscore escapes have
                     * RegExp semantics (for example \w, \t and
                     * backreferences), not identity-escape
                     * semantics. Only escaped punctuation is a
                     * safe single-code-unit literal here. */
                    if (replaceCharacter >= ASCII_DIGIT_ZERO) {
                        if (replaceCharacter <= ASCII_DIGIT_NINE) {
                            replaceValid = 0;
                        }
                    }
                    if (replaceCharacter >= ASCII_UPPER_A) {
                        if (replaceCharacter <= ASCII_UPPER_Z) {
                            replaceValid = 0;
                        }
                    }
                    if (replaceCharacter === ASCII_UNDERSCORE) {
                        replaceValid = 0;
                    }
                    if (replaceCharacter >= ASCII_LOWER_A) {
                        if (replaceCharacter <= ASCII_LOWER_Z) {
                            replaceValid = 0;
                        }
                    }
                }
            } else replaceValid = 0;
        }
        var replaceValueLength = 0;
        if (replaceValid === 1) {
            replaceValueLength = stringLength(
                heapBase, replaceValue);
            var replaceDollarIndex = 0;
            while (replaceDollarIndex < replaceValueLength) {
                if ((stringCharacterCodeUnit(heapBase,
                    replaceValue, replaceDollarIndex) &
                    65535) === 36) replaceValid = 0;
                replaceDollarIndex = replaceDollarIndex + 1;
            }
        }
        var replaceSourceLength = 0;
        var replaceMatchCount = 0;
        if (replaceValid === 1) {
            replaceSourceLength = stringLength(
                heapBase, replaceSource);
            var replaceCountIndex = 0;
            while (replaceCountIndex < replaceSourceLength) {
                if ((stringCharacterCodeUnit(heapBase,
                    replaceSource, replaceCountIndex) & 65535) ===
                    replaceCharacter) {
                    replaceMatchCount = replaceMatchCount + 1;
                }
                replaceCountIndex = replaceCountIndex + 1;
            }
        }
        if (replaceValid === 1) {
            if (replaceMatchCount === 0) {
                setValueCellReference(intrinsicTarget, replaceSource);
                return 1;
            } else {
                var replaceResultLength = replaceSourceLength +
                    replaceMatchCount * (replaceValueLength - 1);
                var replaceResultBytes = (STRING_CHARS +
                    replaceResultLength * 2 + 7) & -8;
                if (replaceResultLength >= 0) {
                    if (reserveNativeAllocationKernel(
                            heapBase, state,
                            replaceResultBytes) === 0) replaceValid = 0;
                }
                var replaceResult = engineHeapBump(
                    heapBase, state);
                if (replaceResultLength < 0) replaceValid = 0;
                if (replaceResult + replaceResultBytes >
                    engineHeapLimit(heapBase, state)) {
                    replaceValid = 0;
                    replaceAllocationFailed = 1;
                }
                if (replaceValid === 1) {
                    setRecordType(heapBase, replaceResult,
                                  RecordLayout.HEAP_TYPE_STRING);
                    setRecordSize(heapBase, replaceResult,
                                  replaceResultBytes);
                    setRecordMark(heapBase, replaceResult, 0);
                    setRecordFlags(heapBase, replaceResult, 0);
                    setStringLength(heapBase, replaceResult,
                                    replaceResultLength);
                    var replaceSourceIndex = 0;
                    var replaceResultIndex = 0;
                    while (replaceSourceIndex <
                           replaceSourceLength) {
                        var replaceSourceCode =
                            stringCharacterCodeUnit(heapBase,
                                replaceSource,
                                replaceSourceIndex) & 65535;
                        if (replaceSourceCode ===
                            replaceCharacter) {
                            var replaceCopyIndex = 0;
                            while (replaceCopyIndex <
                                   replaceValueLength) {
                                var replaceCode =
                                    stringCharacterCodeUnit(
                                        heapBase, replaceValue,
                                        replaceCopyIndex) & 65535;
                                setStringCharacterByte(heapBase,
                                    replaceResult,
                                    replaceResultIndex * 2,
                                    replaceCode & 255);
                                setStringCharacterByte(heapBase,
                                    replaceResult,
                                    replaceResultIndex * 2 + 1,
                                    (replaceCode >>> 8) & 255);
                                replaceResultIndex =
                                    replaceResultIndex + 1;
                                replaceCopyIndex =
                                    replaceCopyIndex + 1;
                            }
                        } else {
                            setStringCharacterByte(heapBase,
                                replaceResult,
                                replaceResultIndex * 2,
                                replaceSourceCode & 255);
                            setStringCharacterByte(heapBase,
                                replaceResult,
                                replaceResultIndex * 2 + 1,
                                (replaceSourceCode >>> 8) & 255);
                            replaceResultIndex =
                                replaceResultIndex + 1;
                        }
                        replaceSourceIndex =
                            replaceSourceIndex + 1;
                    }
                    initializeUnhashedStringKernel(heapBase, replaceResult);
                    setEngineHeapBump(heapBase, state,
                        replaceResult + replaceResultBytes);
                    setValueCellReference(intrinsicTarget, replaceResult);
                    return 1;
                }
            }
        }

        if (replaceAllocationFailed === 1) return 2;
        return 0;
    }

    function strictValueCellsEqualKernel(heapBase, left, right) {
        var leftTag = valueCellTag(0, left);
        var rightTag = valueCellTag(0, right);
        if (leftTag === VALUE_TAG_INT32) {
            if (rightTag === VALUE_TAG_INT32) {
                if (load32(left + RecordLayout.VALUE_CELL_LOW) ===
                    load32(right + RecordLayout.VALUE_CELL_LOW)) return 1;
                return 0;
            }
            if (rightTag === VALUE_TAG_DOUBLE) {
                return equalF64(loadNumberF64(left + RecordLayout.VALUE_CELL_LOW,
                                              leftTag),
                                loadNumberF64(right + RecordLayout.VALUE_CELL_LOW,
                                              rightTag));
            }
            return 0;
        }
        if (leftTag === VALUE_TAG_DOUBLE) {
            if (rightTag !== VALUE_TAG_INT32) {
                if (rightTag !== VALUE_TAG_DOUBLE) return 0;
            }
            return equalF64(loadNumberF64(left + RecordLayout.VALUE_CELL_LOW, leftTag),
                            loadNumberF64(right + RecordLayout.VALUE_CELL_LOW, rightTag));
        }
        if (leftTag !== rightTag) return 0;
        if (leftTag === RecordLayout.VALUE_TAG_REFERENCE) {
            var leftReference = valueCellReference(0, left);
            var rightReference = valueCellReference(0, right);
            if (leftReference === rightReference) return 1;
            if (recordType(heapBase, leftReference) !== RecordLayout.HEAP_TYPE_STRING) {
                return 0;
            }
            if (recordType(heapBase, rightReference) !== RecordLayout.HEAP_TYPE_STRING) {
                return 0;
            }
            return stringKeysEqualKernel(
                heapBase, leftReference, rightReference);
        }
        if (leftTag === VALUE_TAG_UNDEFINED) return 1;
        if (leftTag === VALUE_TAG_NULL) return 1;
        if (leftTag === VALUE_TAG_FALSE) return 1;
        if (leftTag === VALUE_TAG_TRUE) return 1;
        return 0;
    }

    function isNegativeZeroCellKernel(cell) {
        if (valueCellTag(0, cell) !== VALUE_TAG_DOUBLE) return 0;
        if (valueCellDoubleLow(0, cell) !== 0) return 0;
        if (valueCellDoubleHigh(0, cell) !== IEEE754_NEGATIVE_ZERO_HIGH) return 0;
        return 1;
    }

    function sameValueCellsKernel(heapBase, left, right) {
        if (strictValueCellsEqualKernel(heapBase, left, right) === 1) {
            if (isNegativeZeroCellKernel(left) !== isNegativeZeroCellKernel(right)) return 0;
            return 1;
        }
        if (valueCellTag(0, left) !== VALUE_TAG_DOUBLE ||
            valueCellTag(0, right) !== VALUE_TAG_DOUBLE) return 0;
        /* Strict equality rejects NaN, whereas SameValue accepts two NaNs. */
        if (equalF64(loadF64(left + RecordLayout.VALUE_CELL_LOW), loadF64(left + RecordLayout.VALUE_CELL_LOW)) !== 0) return 0;
        if (equalF64(loadF64(right + RecordLayout.VALUE_CELL_LOW), loadF64(right + RecordLayout.VALUE_CELL_LOW)) !== 0) return 0;
        return 1;
    }

    /* Work in the negative domain so INT32_MIN never needs an overflowing
     * absolute value. Decimal digits are ASCII UTF-16 code units. */
    function integerDecimalLengthKernel(number) {
        var length = 1;
        if (number < 0) length = length + 1;
        else number = -number;
        while (number <= -DECIMAL_RADIX) {
            number = divideI32(number, DECIMAL_RADIX);
            length = length + 1;
        }
        return length;
    }

    function integerDecimalCodeUnitKernel(number, index) {
        if (number < 0) {
            if (index === 0) return ASCII_MINUS;
            index = index - 1;
        } else number = -number;
        var digits = integerDecimalLengthKernel(number) - 1;
        /* Zero has no sign; every other working value is negative. */
        if (number === 0) digits = 1;
        var remaining = digits - index - 1;
        while (remaining > 0) {
            number = divideI32(number, DECIMAL_RADIX);
            remaining = remaining - 1;
        }
        var quotient = divideI32(number, DECIMAL_RADIX);
        return ASCII_ZERO + quotient * DECIMAL_RADIX - number;
    }

    var stringKeysEqualKernel = StringKeyKernels.stringKeysEqualKernel;
    var equalLengthStringKeysEqualKernel = StringKeyKernels.equalLengthStringKeysEqualKernel;
    var stringKeyHashKernel = StringKeyKernels.stringKeyHashKernel;
    var initializeUnhashedStringKernel = StringKeyKernels.initializeUnhashedStringKernel;
    var computeStringKeyHashKernel = StringKeyKernels.computeStringKeyHashKernel;
    var integerPropertyKeyHashKernel = StringKeyKernels.integerPropertyKeyHashKernel;
    var stringCharacterCodeUnit = StringKeyKernels.stringCharacterCodeUnit;
    var indirectStringCharacterCodeUnitKernel = StringKeyKernels.indirectStringCharacterCodeUnitKernel;

    function stringTreeDepthKernel(heapBase, string) {
        if ((recordFlags(heapBase, string) & RecordLayout.STRING_ROPE_FLAG) === 0) return 0;
        return stringRopeDepth(heapBase, string);
    }

    function allocateStringSliceKernel(heapBase, state, backing, start, length) {
        if (start === 0) {
            if (length === stringLength(heapBase, backing)) return backing;
        }
        while ((recordFlags(heapBase, backing) & RecordLayout.STRING_SLICE_FLAG) !== 0) {
            start = start + stringSliceStart(heapBase, backing);
            backing = stringSliceBacking(heapBase, backing);
        }
        if (reserveNativeAllocationKernel(
                heapBase, state, RecordLayout.STRING_SLICE_RECORD_BYTES) === 0) return 0;
        var result = engineHeapBump(heapBase, state);
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, RecordLayout.STRING_SLICE_RECORD_BYTES);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, RecordLayout.STRING_SLICE_FLAG);
        setStringLength(heapBase, result, length);
        initializeUnhashedStringKernel(heapBase, result);
        setStringSliceBacking(heapBase, result, backing);
        setStringSliceStart(heapBase, result, start);
        setEngineHeapBump(heapBase, state, result + RecordLayout.STRING_SLICE_RECORD_BYTES);
        return result;
    }

    function allocateStringRopeKernel(heapBase, state, left, right) {
        var leftLength = stringLength(heapBase, left);
        var rightLength = stringLength(heapBase, right);
        var length = leftLength + rightLength;
        if (length < leftLength) return 0;
        if (reserveNativeAllocationKernel(
                heapBase, state, RecordLayout.STRING_ROPE_RECORD_BYTES) === 0) return 0;
        var rope = engineHeapBump(heapBase, state);
        if (rope + RecordLayout.STRING_ROPE_RECORD_BYTES >
                engineHeapLimit(heapBase, state)) return 0;
        var leftDepth = stringTreeDepthKernel(heapBase, left);
        var rightDepth = stringTreeDepthKernel(heapBase, right);
        var depth = leftDepth;
        if (rightDepth > depth) depth = rightDepth;
        depth = depth + 1;
        setRecordType(heapBase, rope, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, rope, RecordLayout.STRING_ROPE_RECORD_BYTES);
        setRecordMark(heapBase, rope, 0);
        setRecordFlags(heapBase, rope, RecordLayout.STRING_ROPE_FLAG);
        setStringLength(heapBase, rope, length);
        initializeUnhashedStringKernel(heapBase, rope);
        setStringRopeLeft(heapBase, rope, left);
        setStringRopeRight(heapBase, rope, right);
        setStringRopeDepth(heapBase, rope, depth);
        setEngineHeapBump(heapBase, state,
                          rope + RecordLayout.STRING_ROPE_RECORD_BYTES);
        return rope;
    }

    function flatStringAllocationBytesKernel(length) {
        return (STRING_CHARS + length * RecordLayout.STRING_CODE_UNIT_BYTES + RecordLayout.RECORD_ALIGNMENT - 1) &
            -RecordLayout.RECORD_ALIGNMENT;
    }

    function allocateFlatStringConcatenationKernel(
            heapBase, state, left, right) {
        var leftLength = stringLength(heapBase, left);
        var rightLength = stringLength(heapBase, right);
        var length = leftLength + rightLength;
        if (length < leftLength) return 0;
        var bytes = flatStringAllocationBytesKernel(length);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) {
            return 0;
        }
        var result = engineHeapBump(heapBase, state);
        if (result + bytes > engineHeapLimit(heapBase, state)) return 0;
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, bytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setStringLength(heapBase, result, length);
        var index = 0;
        while (index < length) {
            var code = 0;
            if (index < leftLength) {
                code = stringCharacterCodeUnit(heapBase, left, index) & 65535;
            } else {
                code = stringCharacterCodeUnit(
                    heapBase, right, index - leftLength) & 65535;
            }
            setStringCharacterByte(
                heapBase, result, index * 2, code & 255);
            setStringCharacterByte(
                heapBase, result, index * 2 + 1, (code >>> 8) & 255);
            index = index + 1;
        }
        initializeUnhashedStringKernel(heapBase, result);
        setEngineHeapBump(heapBase, state, result + bytes);
        return result;
    }

    /* Rebalance already balanced children after one spine join. Their height
     * difference is at most two. A rotation alone is not a general join of
     * trees with arbitrarily different heights. */
    function balanceStringTreesKernel(heapBase, state, left, right) {
        var leftDepth = stringTreeDepthKernel(heapBase, left);
        var rightDepth = stringTreeDepthKernel(heapBase, right);
        if (leftDepth > rightDepth + 1) {
            if ((recordFlags(heapBase, left) & RecordLayout.STRING_ROPE_FLAG) === 0) {
                return allocateStringRopeKernel(
                    heapBase, state, left, right);
            }
            var leftLeft = stringRopeLeft(heapBase, left);
            var leftRight = stringRopeRight(heapBase, left);
            var leftLeftDepth = stringTreeDepthKernel(heapBase, leftLeft);
            var leftRightDepth = stringTreeDepthKernel(heapBase, leftRight);
            if (leftLeftDepth >= leftRightDepth) {
                var rotatedRight = allocateStringRopeKernel(
                    heapBase, state, leftRight, right);
                if (rotatedRight === 0) return 0;
                return allocateStringRopeKernel(
                    heapBase, state, leftLeft, rotatedRight);
            }
            if ((recordFlags(heapBase, leftRight) &
                    RecordLayout.STRING_ROPE_FLAG) === 0) return 0;
            var pivotLeft = stringRopeLeft(heapBase, leftRight);
            var pivotRight = stringRopeRight(heapBase, leftRight);
            var rotatedLeft = allocateStringRopeKernel(
                heapBase, state, leftLeft, pivotLeft);
            if (rotatedLeft === 0) return 0;
            rotatedRight = allocateStringRopeKernel(
                heapBase, state, pivotRight, right);
            if (rotatedRight === 0) return 0;
            return allocateStringRopeKernel(
                heapBase, state, rotatedLeft, rotatedRight);
        }
        if (rightDepth > leftDepth + 1) {
            if ((recordFlags(heapBase, right) & RecordLayout.STRING_ROPE_FLAG) === 0) {
                return allocateStringRopeKernel(
                    heapBase, state, left, right);
            }
            var rightLeft = stringRopeLeft(heapBase, right);
            var rightRight = stringRopeRight(heapBase, right);
            var rightLeftDepth = stringTreeDepthKernel(heapBase, rightLeft);
            var rightRightDepth = stringTreeDepthKernel(heapBase, rightRight);
            if (rightRightDepth >= rightLeftDepth) {
                rotatedLeft = allocateStringRopeKernel(
                    heapBase, state, left, rightLeft);
                if (rotatedLeft === 0) return 0;
                return allocateStringRopeKernel(
                    heapBase, state, rotatedLeft, rightRight);
            }
            if ((recordFlags(heapBase, rightLeft) &
                    RecordLayout.STRING_ROPE_FLAG) === 0) return 0;
            pivotLeft = stringRopeLeft(heapBase, rightLeft);
            pivotRight = stringRopeRight(heapBase, rightLeft);
            rotatedLeft = allocateStringRopeKernel(
                heapBase, state, left, pivotLeft);
            if (rotatedLeft === 0) return 0;
            rotatedRight = allocateStringRopeKernel(
                heapBase, state, pivotRight, rightRight);
            if (rotatedRight === 0) return 0;
            return allocateStringRopeKernel(
                heapBase, state, rotatedLeft, rotatedRight);
        }
        return allocateStringRopeKernel(heapBase, state, left, right);
    }

    function joinBalancedStringTreesKernel(heapBase, state, left, right) {
        var leftDepth = stringTreeDepthKernel(heapBase, left);
        var rightDepth = stringTreeDepthKernel(heapBase, right);
        if (leftDepth > rightDepth + 1) {
            var joinedRight = joinBalancedStringTreesKernel(heapBase, state,
                stringRopeRight(heapBase, left), right);
            if (joinedRight === 0) return 0;
            return balanceStringTreesKernel(heapBase, state,
                stringRopeLeft(heapBase, left), joinedRight);
        }
        if (rightDepth > leftDepth + 1) {
            var joinedLeft = joinBalancedStringTreesKernel(heapBase, state,
                left, stringRopeLeft(heapBase, right));
            if (joinedLeft === 0) return 0;
            return balanceStringTreesKernel(heapBase, state,
                joinedLeft, stringRopeRight(heapBase, right));
        }
        return allocateStringRopeKernel(heapBase, state, left, right);
    }

    /* At most three replacement nodes per rebalance, plus the joining node.
     * Reserving the whole transaction avoids repeatedly failing its last
     * allocation when collection can reclaim only the discarded prefix. */
    function stringJoinRecordBoundKernel(depthDifference) {
        if (depthDifference < 0) depthDifference = -depthDifference;
        if (depthDifference <= 1) return 1;
        var recordsPerRebalance = 3;
        return 1 + recordsPerRebalance * (depthDifference - 1);
    }

    /* A forest is a sequence of balanced blocks, largest rank first. Appending
     * carries equal/smaller ranks just like a binary counter: repeated appends
     * do not copy the entire search path. An APPEND root additionally holds a
     * short, length-bounded tail. Neither operation mutates an older string. */
    function allocateStringSequenceKernel(heapBase, state, left, right, mode) {
        var result = allocateStringRopeKernel(heapBase, state, left, right);
        if (result !== 0) setRecordFlags(heapBase, result, RecordLayout.STRING_ROPE_FLAG | mode);
        return result;
    }

    function stringAppendTailLengthKernel(heapBase, string) {
        return stringLength(heapBase, string) -
            stringLength(heapBase, stringRopeLeft(heapBase, string));
    }

    function stringAppendTailRecordBoundKernel(heapBase, string) {
        if (stringAppendTailLengthKernel(heapBase, string) ===
                stringLength(heapBase, stringRopeRight(heapBase, string))) return 0;
        return 1;
    }

    /* Promote only the root's visible prefix of its backing. A full visible
     * backing can become an ordinary block once frozen. Older roots whose
     * backing has since grown need an immutable length-bounded slice. */
    function stringAppendTailKernel(heapBase, state, string) {
        var backing = stringRopeRight(heapBase, string);
        var length = stringAppendTailLengthKernel(heapBase, string);
        if (length === stringLength(heapBase, backing)) {
            var flags = recordFlags(heapBase, backing);
            setRecordFlags(heapBase, backing, flags & ~RecordLayout.STRING_APPEND_BACKING_FLAG);
            return backing;
        }
        return allocateStringSliceKernel(heapBase, state, backing, 0, length);
    }

    function stringAppendCapacityKernel(length) {
        var capacity = RecordLayout.STRING_INITIAL_APPEND_CODE_UNITS;
        while (capacity < length) capacity = capacity + capacity;
        return capacity;
    }

    function allocateStringAppendBackingKernel(heapBase, state, source, sourceLength, right) {
        var length = sourceLength + stringLength(heapBase, right);
        var capacity = stringAppendCapacityKernel(length);
        var bytes = flatStringAllocationBytesKernel(capacity);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var result = engineHeapBump(heapBase, state);
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, bytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, RecordLayout.STRING_APPEND_BACKING_FLAG);
        setStringLength(heapBase, result, length);
        initializeUnhashedStringKernel(heapBase, result);
        var index = 0;
        while (index < capacity) {
            var code = 0;
            if (index < sourceLength) code = stringCharacterCodeUnit(heapBase, source, index);
            else if (index < length) code = stringCharacterCodeUnit(heapBase, right, index - sourceLength);
            /* Initialize unused capacity too: snapshots must not capture
             * bytes left by an earlier allocation in the same free span. */
            setStringCharacterByte(heapBase, result, index * RecordLayout.STRING_CODE_UNIT_BYTES, code & 255);
            setStringCharacterByte(heapBase, result, index * RecordLayout.STRING_CODE_UNIT_BYTES + 1, (code >>> 8) & 255);
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, result + bytes);
        return result;
    }

    /* Private backings grow only past their written high-water mark. Every
     * observable root has its own immutable length, so older values cannot
     * see these writes. A branch from an older root copies at most one tail;
     * frozen/hashed/shared representations also take that bounded copy path. */
    function extendStringAppendKernel(heapBase, state, left, right) {
        /* Most concatenations are one-off. Borrow their immutable right
         * operand directly; allocate private capacity only on a later append. */
        if ((recordFlags(heapBase, left) & RecordLayout.STRING_APPEND_FLAG) === 0) {
            return allocateStringSequenceKernel(heapBase, state, left, right, RecordLayout.STRING_APPEND_FLAG);
        }
        var prefix = stringRopeLeft(heapBase, left);
        var backing = stringRopeRight(heapBase, left);
        var visibleLength = stringAppendTailLengthKernel(heapBase, left);
        var canExtend = 0;
        var needed = visibleLength + stringLength(heapBase, right);
        if (recordFlags(heapBase, backing) === RecordLayout.STRING_APPEND_BACKING_FLAG &&
                stringLength(heapBase, backing) === visibleLength &&
                needed * RecordLayout.STRING_CODE_UNIT_BYTES <= recordSize(heapBase, backing) - STRING_CHARS) canExtend = 1;
        var bytes = RecordLayout.STRING_ROPE_RECORD_BYTES;
        if (canExtend === 0) bytes = bytes + flatStringAllocationBytesKernel(
            stringAppendCapacityKernel(needed));
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        if (canExtend === 0) {
            backing = allocateStringAppendBackingKernel(heapBase, state, backing, visibleLength, right);
            if (backing === 0) return 0;
        } else {
            var index = 0;
            var rightLength = stringLength(heapBase, right);
            while (index < rightLength) {
                var code = stringCharacterCodeUnit(heapBase, right, index);
                setStringCharacterByte(heapBase, backing, (visibleLength + index) * RecordLayout.STRING_CODE_UNIT_BYTES, code & 255);
                setStringCharacterByte(heapBase, backing, (visibleLength + index) * RecordLayout.STRING_CODE_UNIT_BYTES + 1, (code >>> 8) & 255);
                index = index + 1;
            }
            setStringLength(heapBase, backing, visibleLength + rightLength);
        }
        return allocateStringSequenceKernel(heapBase, state, prefix, backing, RecordLayout.STRING_APPEND_FLAG);
    }

    function appendStringBlockKernel(heapBase, state, prefix, block) {
        while (prefix !== 0) {
            var tail = prefix;
            var before = 0;
            if ((recordFlags(heapBase, prefix) & RecordLayout.STRING_FOREST_FLAG) !== 0) {
                tail = stringRopeRight(heapBase, prefix);
                before = stringRopeLeft(heapBase, prefix);
            }
            if (stringTreeDepthKernel(heapBase, tail) > stringTreeDepthKernel(heapBase, block)) {
                return allocateStringSequenceKernel(heapBase, state, prefix, block,
                    RecordLayout.STRING_FOREST_FLAG);
            }
            block = joinBalancedStringTreesKernel(heapBase, state, tail, block);
            if (block === 0) return 0;
            prefix = before;
        }
        return block;
    }

    function stringAppendRecordBoundKernel(heapBase, prefix, depthUpper) {
        var records = 0;
        while (prefix !== 0) {
            var tail = prefix;
            var before = 0;
            if ((recordFlags(heapBase, prefix) & RecordLayout.STRING_FOREST_FLAG) !== 0) {
                tail = stringRopeRight(heapBase, prefix);
                before = stringRopeLeft(heapBase, prefix);
            }
            var depth = stringTreeDepthKernel(heapBase, tail);
            if (depth > depthUpper) return records + 1;
            records = records + stringJoinRecordBoundKernel(depthUpper - depth);
            depthUpper = depthUpper + 1;
            prefix = before;
        }
        return records;
    }

    /* Interval arithmetic bounds normalization before allocating anything.
     * Named wrappers select record count or depth; the shared traversal has
     * ordinary JS truth-value semantics, not compiler-special parameters. */
    function stringNormalizationBoundKernel(heapBase, string, wantDepth) {
        if ((recordFlags(heapBase, string) &
                (RecordLayout.STRING_FOREST_FLAG | RecordLayout.STRING_APPEND_FLAG)) === 0) {
            if (wantDepth) return stringTreeDepthKernel(heapBase, string);
            return 0;
        }
        var suffix = stringRopeRight(heapBase, string);
        var prefix = stringRopeLeft(heapBase, string);
        var minimum = stringTreeDepthKernel(heapBase, suffix);
        var maximum = minimum;
        var records = 0;
        if ((recordFlags(heapBase, string) & RecordLayout.STRING_APPEND_FLAG) !== 0) {
            records = stringAppendTailRecordBoundKernel(heapBase, string);
        }
        while (prefix !== 0) {
            var block = prefix;
            var before = 0;
            if ((recordFlags(heapBase, prefix) & RecordLayout.STRING_FOREST_FLAG) !== 0) {
                block = stringRopeRight(heapBase, prefix);
                before = stringRopeLeft(heapBase, prefix);
            }
            var depth = stringTreeDepthKernel(heapBase, block);
            var lowDifference = depth - minimum;
            if (lowDifference < 0) lowDifference = -lowDifference;
            var highDifference = depth - maximum;
            if (highDifference < 0) highDifference = -highDifference;
            if (highDifference > lowDifference) lowDifference = highDifference;
            records = records + stringJoinRecordBoundKernel(lowDifference);
            if (depth > minimum) minimum = depth;
            if (depth > maximum) maximum = depth;
            maximum = maximum + 1;
            prefix = before;
        }
        if (wantDepth) return maximum;
        return records;
    }

    function stringNormalizationRecordBoundKernel(heapBase, string) {
        return stringNormalizationBoundKernel(heapBase, string, 0);
    }

    function stringNormalizedDepthBoundKernel(heapBase, string) {
        return stringNormalizationBoundKernel(heapBase, string, 1);
    }

    function normalizeStringTreeKernel(heapBase, state, string) {
        if ((recordFlags(heapBase, string) &
                (RecordLayout.STRING_FOREST_FLAG | RecordLayout.STRING_APPEND_FLAG)) === 0) return string;
        var result = stringRopeRight(heapBase, string);
        if ((recordFlags(heapBase, string) & RecordLayout.STRING_APPEND_FLAG) !== 0) {
            result = stringAppendTailKernel(heapBase, state, string);
            if (result === 0) return 0;
        }
        var prefix = stringRopeLeft(heapBase, string);
        while (prefix !== 0) {
            var block = prefix;
            var before = 0;
            if ((recordFlags(heapBase, prefix) & RecordLayout.STRING_FOREST_FLAG) !== 0) {
                block = stringRopeRight(heapBase, prefix);
                before = stringRopeLeft(heapBase, prefix);
            }
            result = joinBalancedStringTreesKernel(heapBase, state, block, result);
            if (result === 0) return 0;
            prefix = before;
        }
        return result;
    }

    function concatenateStringsKernel(heapBase, state, left, right) {
        var leftLength = stringLength(heapBase, left);
        var rightLength = stringLength(heapBase, right);
        if (leftLength === 0) return right;
        if (rightLength === 0) return left;
        if (rightLength > RecordLayout.MAX_STRING_CODE_UNITS - leftLength) return 0;
        if (leftLength + rightLength <= RecordLayout.STRING_FLAT_CONCAT_CODE_UNITS) {
            return allocateFlatStringConcatenationKernel(heapBase, state, left, right);
        }
        var leftFlags = recordFlags(heapBase, left);
        var sequenceFlags = RecordLayout.STRING_FOREST_FLAG | RecordLayout.STRING_APPEND_FLAG;
        /* Ordinary blocks of adjacent ranks already satisfy AVL balance.
         * Their join needs just one allocation, not forest normalization or
         * an append-capacity transaction. Keep this common case direct. */
        if ((leftFlags & sequenceFlags) === 0 &&
                (recordFlags(heapBase, right) & sequenceFlags) === 0) {
            var depthDifference = stringTreeDepthKernel(heapBase, left) - stringTreeDepthKernel(heapBase, right);
            if (depthDifference >= -1 && depthDifference <= 1) {
                return allocateStringRopeKernel(heapBase, state, left, right);
            }
        }
        if (rightLength <= RecordLayout.STRING_APPEND_TAIL_CODE_UNITS &&
                (leftFlags & RecordLayout.STRING_APPEND_FLAG) !== 0) {
            var tailLength = stringAppendTailLengthKernel(heapBase, left);
            if (tailLength <= RecordLayout.STRING_APPEND_TAIL_CODE_UNITS - rightLength) {
                return extendStringAppendKernel(heapBase, state, left, right);
            }
        }
        var prefix = left;
        var oldTail = 0;
        if ((leftFlags & RecordLayout.STRING_APPEND_FLAG) !== 0) {
            prefix = stringRopeLeft(heapBase, left);
            oldTail = stringRopeRight(heapBase, left);
        }
        var rightBound = stringNormalizationRecordBoundKernel(heapBase, right);
        var rightDepth = stringNormalizedDepthBoundKernel(heapBase, right);
        var bound = rightBound;
        if (oldTail !== 0) bound = bound + stringAppendTailRecordBoundKernel(heapBase, left);
        if (rightLength <= RecordLayout.STRING_APPEND_TAIL_CODE_UNITS) {
            if (oldTail !== 0) bound = bound + stringAppendRecordBoundKernel(heapBase, prefix,
                stringTreeDepthKernel(heapBase, oldTail));
            bound = bound + 1;
        } else {
            if (oldTail !== 0) {
                /* A flat append tail has depth zero. Normalization never
                 * increases the input's maximum block depth beyond this bound. */
                bound = bound + stringJoinRecordBoundKernel(rightDepth);
                rightDepth = rightDepth + 1;
            }
            bound = bound + stringAppendRecordBoundKernel(heapBase, prefix, rightDepth);
        }
        if (reserveNativeAllocationKernel(heapBase, state,
                bound * RecordLayout.STRING_ROPE_RECORD_BYTES) === 0) return 0;
        right = normalizeStringTreeKernel(heapBase, state, right);
        if (right === 0) return 0;
        if (oldTail !== 0) {
            oldTail = stringAppendTailKernel(heapBase, state, left);
            if (oldTail === 0) return 0;
        }
        if (rightLength <= RecordLayout.STRING_APPEND_TAIL_CODE_UNITS) {
            if (oldTail !== 0) {
                prefix = appendStringBlockKernel(heapBase, state, prefix, oldTail);
                if (prefix === 0) return 0;
            }
            return extendStringAppendKernel(heapBase, state, prefix, right);
        }
        if (oldTail !== 0) {
            right = joinBalancedStringTreesKernel(heapBase, state, oldTail, right);
            if (right === 0) return 0;
        }
        return appendStringBlockKernel(heapBase, state, prefix, right);
    }

    /* Keep the complete Boolean receiver operation, including brand errors,
     * outside the generic call dispatcher. Return its ordinary completion /
     * unwound-exception protocol; zero leaves allocation/error diagnostics to
     * the original callsite. No host conversion supplies these semantics. */
    /* Object.prototype.__proto__ is an ordinary inherited accessor. Reads
     * on primitives borrow their wrapper prototype without allocating a box;
     * writes to primitives are no-ops. No link changes until validation ends. */
    function legacyPrototypeAccessorKernel(heapBase, target, receiver, argument,
            stringSupport, intrinsicId) {
        var receiverTag = VALUE_TAG_UNDEFINED;
        if (receiver !== 0) receiverTag = valueCellTag(0, receiver);
        if (receiverTag === VALUE_TAG_UNDEFINED || receiverTag === VALUE_TAG_NULL) return 0;
        var object = 0;
        var prototypeIndex = RuntimeSupportLayout.NUMBER_PROTOTYPE;
        if (receiverTag === VALUE_TAG_REFERENCE) {
            var reference = valueCellReference(0, receiver);
            if (objectReferenceIsObjectKernel(heapBase, reference) === 1) object = reference;
            else prototypeIndex = RuntimeSupportLayout.STRING_PROTOTYPE;
        } else if (receiverTag === VALUE_TAG_TRUE || receiverTag === VALUE_TAG_FALSE) {
            prototypeIndex = RuntimeSupportLayout.BOOLEAN_PROTOTYPE;
        }
        if (intrinsicId === NativeIntrinsics.OBJECT_PROTO_GET) {
            var prototypeReference = 0;
            if (object !== 0) prototypeReference = objectPrototypeReferenceKernel(heapBase, object);
            else prototypeReference = valueCellReference(0, vectorCellAddress(heapBase, stringSupport, prototypeIndex));
            if (prototypeReference !== 0) setValueCellReference(target, prototypeReference);
            else {
                setValueCellUndefined(target);
                setValueCellTag(0, target, VALUE_TAG_NULL);
            }
            return 1;
        }
        var next = 0;
        if (argument === 0) {
            setValueCellUndefined(target);
            return 1;
        }
        var argumentTag = valueCellTag(0, argument);
        if (argumentTag === VALUE_TAG_REFERENCE) {
            next = valueCellReference(0, argument);
            if (objectReferenceIsObjectKernel(heapBase, next) === 0) {
                setValueCellUndefined(target);
                return 1;
            }
        } else if (argumentTag !== VALUE_TAG_NULL) {
            setValueCellUndefined(target);
            return 1;
        }
        if (object !== 0 && objectPrototypeReferenceKernel(heapBase, object) !== next) {
            if (object === valueCellReference(0, vectorCellAddress(heapBase,
                    stringSupport, RuntimeSupportLayout.OBJECT_PROTOTYPE))) return 0;
            if (objectIsExtensibleKernel(heapBase, object) === 0) return 0;
            var ancestor = next;
            while (ancestor !== 0) {
                if (ancestor === object) return 0;
                ancestor = objectPrototypeReferenceKernel(heapBase, ancestor);
            }
            var type = recordType(heapBase, object);
            if (type === RecordLayout.HEAP_TYPE_REGEXP) setRegexpPrototype(heapBase, object, next);
            else if (type === RecordLayout.HEAP_TYPE_BUFFER_VIEW) setBufferViewPrototype(heapBase, object, next);
            else setObjectPrototype(heapBase, object, next);
        }
        setValueCellUndefined(target);
        return 1;
    }

    function booleanPrototypeCallKernel(heapBase, state, frame, target,
            registers, receiverIndex, stringSupport, intrinsicId) {
        var receiver = 0;
        var tag = VALUE_TAG_UNDEFINED;
        if (receiverIndex >= 0) {
            receiver = valueCellAddress(0, registers, receiverIndex);
            tag = valueCellTag(0, receiver);
        }
        if (tag === VALUE_TAG_REFERENCE) {
            receiver = primitiveWrapperValueCellKernel(heapBase, valueCellReference(0, receiver), stringSupport);
            if (receiver === 0) tag = VALUE_TAG_UNDEFINED;
            else tag = valueCellTag(0, receiver);
        }
        if (tag !== VALUE_TAG_TRUE && tag !== VALUE_TAG_FALSE) {
            var error = engineScratchRightAddress(heapBase, state);
            if (raiseTypeErrorKernel(heapBase, state, frame, error, stringSupport) === 1) {
                return INTRINSIC_RESULT_EXCEPTION_HANDLED;
            }
            return 0;
        }
        if (intrinsicId === NativeIntrinsics.BOOLEAN_TO_STRING) {
            var text = RuntimeSupportLayout.FALSE_STRING;
            if (tag === VALUE_TAG_TRUE) text = RuntimeSupportLayout.TRUE_STRING;
            copyValueCell(target, vectorCellAddress(heapBase, stringSupport, text));
        } else copyValueCell(target, receiver);
        return 1;
    }

    function primitiveWrapperValueCellKernel(
            heapBase, object, stringSupport) {
        var objectType = recordType(heapBase, object);
        if (objectType < RecordLayout.HEAP_TYPE_OBJECT) return 0;
        if (objectType > RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        if ((recordFlags(heapBase, object) & ObjectClassFlags.PRIMITIVE_WRAPPER) === 0) return 0;
        var keyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.PRIMITIVE_VALUE_KEY);
        if (valueCellTag(0, keyCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var key = valueCellReference(0, keyCell);
        var property = lastOwnPropertyEntryKernel(heapBase, object);
        while (property !== 0) {
            if (stringKeysEqualKernel(
                    heapBase, ownPropertyEntryKeyKernel(heapBase, object, property), key) === 1) {
                return ownPropertyEntryValueCellKernel(heapBase, object, property);
            }
            property = previousOwnPropertyEntryKernel(heapBase, object, property);
        }
        return 0;
    }

    /* Guest truthiness reads tags and string length, never host coercions. */
    function valueCellTruthyKernel(heapBase, cell) {
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_UNDEFINED) return 0;
        if (tag === VALUE_TAG_NULL) return 0;
        if (tag === VALUE_TAG_FALSE) return 0;
        if (tag === VALUE_TAG_TRUE) return 1;
        if (tag === RecordLayout.VALUE_TAG_REFERENCE) {
            var reference = valueCellReference(0, cell);
            if (recordType(heapBase, reference) === RecordLayout.HEAP_TYPE_STRING) {
                if (stringLength(heapBase, reference) === 0) return 0;
            }
            return 1;
        }
        if (tag === VALUE_TAG_INT32) {
            if (valueCellInt32(0, cell) === 0) return 0;
            return 1;
        }
        if (tag === VALUE_TAG_DOUBLE) {
            var numberLow = load32(cell + RecordLayout.VALUE_CELL_LOW);
            var numberHigh = load32(cell + RecordLayout.VALUE_CELL_HIGH) & 2147483647;
            if (numberLow === 0) {
                if (numberHigh === 0) {
                    return 0;
                }
            }
            if ((numberHigh & 2146435072) === 2146435072) {
                if ((numberHigh & 1048575) !== 0) return 0;
                if (numberLow !== 0) return 0;
            }
            return 1;
        }
        return 1;
    }

    /* Array [[DefineOwnProperty]] length adapter. Observable ToNumber work
     * belongs to the guest continuation; this primitive accepts normalized
     * integer lengths and applies ordinary nonconfigurable descriptor policy.
     * Descending deletion preserves the ES5 partial-truncation result. */
    function defineArrayLengthDescriptorKernel(heapBase, state, target, objectCell,
            array, lengthKey, valueCell, writableCell, enumerableCell,
            configurableCell, getterCell, setterCell) {
        var elements = arrayElements(heapBase, array);
        var oldLength = arrayLength(heapBase, array), length = oldLength;
        if (valueCell !== 0) {
            if (arrayLengthArgumentKernel(heapBase, state, valueCell) === 0) return 0;
            length = engineScratchRight(heapBase, state);
        }
        var entry = findOwnPropertyEntryKernel(heapBase, state, array, lengthKey);
        var attributes = PropertyAttributes.WRITABLE;
        if (entry !== 0) attributes = ownPropertyEntryAttributesKernel(heapBase, array, entry);
        var present = descriptorPresenceKernel(valueCell, writableCell, enumerableCell,
            configurableCell, getterCell, setterCell);
        var requested = descriptorRequestedAttributesCellsKernel(heapBase, writableCell, enumerableCell, configurableCell);
        var mismatches = 0;
        if (length !== oldLength) mismatches = DescriptorFields.VALUE;
        attributes = ordinaryDescriptorDecisionKernel(1, 1, attributes, present, requested, mismatches);
        if (attributes < 0) return DEFINE_PROPERTY_REJECTED;
        /* Secure exceptional-attribute storage before observable deletions. */
        if (entry === 0 && (attributes & PropertyAttributes.WRITABLE) === 0) {
            entry = appendOwnPropertyEntryKernel(heapBase, state, array, lengthKey, attributes);
            if (entry === 0) return 2;
        }
        var rejected = 0, index = oldLength;
        var keyCell = engineScratchLeftAddress(heapBase, state);
        var receiver = engineScratchRightAddress(heapBase, state);
        setValueCellReference(receiver, array);
        while (unsignedWordLessKernel(length, index) !== 0) {
            /* Walk present storage, not a possibly billion-element logical
             * gap. Select the next own index below the deletion cursor. */
            var next = vectorLength(heapBase, elements);
            if (index >= 0 && next > index) next = index;
            next = next - 1;
            var selectedKey = 0;
            var property = lastOwnPropertyEntryKernel(heapBase, array);
            while (property !== 0) {
                var candidateKey = ownPropertyEntryKeyKernel(heapBase, array, property);
                var candidate = arrayIndexWordKernel(heapBase, candidateKey);
                if (candidate !== -1 && unsignedWordLessKernel(candidate, length) === 0 &&
                    unsignedWordLessKernel(candidate, index) !== 0 &&
                    (next === -1 || unsignedWordLessKernel(next, candidate) !== 0)) {
                    next = candidate;
                    selectedKey = candidateKey;
                }
                property = previousOwnPropertyEntryKernel(heapBase, array, property);
            }
            if (next === -1 || unsignedWordLessKernel(next, length) !== 0) break;
            index = next;
            if (index < 0) setValueCellReference(keyCell, selectedKey);
            else setValueCellInt32(keyCell, index);
            if (deletePropertyKernel(heapBase, state, target, receiver, keyCell, 0, lengthKey, 0) === 0) return 0;
            if (valueCellTag(0, target) === VALUE_TAG_FALSE) {
                length = index + 1;
                index = length;
                rejected = 1;
            }
        }
        var physicalLength = length;
        if (physicalLength < 0 || physicalLength > vectorCapacity(heapBase, elements)) physicalLength = vectorCapacity(heapBase, elements);
        if (physicalLength < vectorLength(heapBase, elements)) {
            var cleared = clearAbsentValueCellsKernel(heapBase, elements, physicalLength, vectorLength(heapBase, elements));
        }
        setVectorLength(heapBase, elements, physicalLength);
        setArrayLength(heapBase, array, length);
        if (entry !== 0) {
            setOwnPropertyEntryAttributesKernel(heapBase, array, entry, attributes);
            unsignedWordCellKernel(ownPropertyEntryValueCellKernel(heapBase, array, entry), length);
        }
        if (rejected !== 0) return DEFINE_PROPERTY_REJECTED;
        setValueCellReference(target, array);
        return 1;
    }

    function objectDefinePropertyKernel(
            heapBase, state, target, registerAddress, argumentsVector, lengthKey, stringSupport) {
        var objectCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        var keyCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 1);
        var descriptorCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 2);
        if (objectCell === 0) return 0;
        if (keyCell === 0) return 0;
        if (descriptorCell === 0) return 0;
        var objectTag = valueCellTag(0, objectCell);
        if (objectTag !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        if (valueCellTag(0, keyCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        if (valueCellTag(0, descriptorCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, objectCell);
        var key = valueCellReference(0, keyCell);
        var descriptor = valueCellReference(0, descriptorCell);
        var objectType = recordType(heapBase, object);
        var descriptorType = recordType(heapBase, descriptor);
        if (objectReferenceIsObjectKernel(heapBase, object) === 0) return 0;
        if (objectReferenceIsObjectKernel(heapBase, descriptor) === 0) return 0;
        if (recordType(heapBase, key) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var arrayLengthDefinition = 0;
        if (objectType === RecordLayout.HEAP_TYPE_ARRAY && arrayReserved(heapBase, object) === 0 &&
            stringKeysEqualKernel(heapBase, key, lengthKey) === 1) arrayLengthDefinition = 1;
        var arrayIndex = -1;
        if (objectType === RecordLayout.HEAP_TYPE_ARRAY) {
            if (arrayReserved(heapBase, object) === 0) arrayIndex = arrayIndexWordKernel(heapBase, key);
            else arrayIndex = propertyKeyIndexKernel(heapBase, key);
        }

        var valueCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.VALUE);
        if (valueCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;
        var writableCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.WRITABLE);
        if (writableCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;
        var enumerableCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.ENUMERABLE);
        if (enumerableCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;
        var configurableCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.CONFIGURABLE);
        if (configurableCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;
        var getterCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.GET);
        if (getterCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;
        var setterCell = descriptorDataFieldCellKernel(heapBase, state, descriptor,
            stringSupport, DescriptorFieldIndex.SET);
        if (setterCell === DESCRIPTOR_FIELD_NEEDS_CALLBACK) return 0;

        var accessorDescriptor = 0;
        if (getterCell !== 0) accessorDescriptor = 1;
        if (setterCell !== 0) accessorDescriptor = 1;
        if (accessorDescriptor !== 0) {
            if (valueCell !== 0) return DEFINE_PROPERTY_REJECTED;
            if (writableCell !== 0) return DEFINE_PROPERTY_REJECTED;
        }
        var getter = 0;
        var setter = 0;
        if (getterCell !== 0) {
            if (valueCellTag(0, getterCell) !== VALUE_TAG_UNDEFINED) {
                if (valueCellTag(0, getterCell) !== RecordLayout.VALUE_TAG_REFERENCE) return DEFINE_PROPERTY_REJECTED;
                getter = valueCellReference(0, getterCell);
                var getterType = recordType(heapBase, getter);
                if (getterType !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                    if (getterType !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return DEFINE_PROPERTY_REJECTED;
                }
            }
        }
        if (setterCell !== 0) {
            if (valueCellTag(0, setterCell) !== VALUE_TAG_UNDEFINED) {
                if (valueCellTag(0, setterCell) !== RecordLayout.VALUE_TAG_REFERENCE) return DEFINE_PROPERTY_REJECTED;
                setter = valueCellReference(0, setterCell);
                var setterType = recordType(heapBase, setter);
                if (setterType !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                    if (setterType !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return DEFINE_PROPERTY_REJECTED;
                }
            }
        }
        if (arrayLengthDefinition !== 0) return defineArrayLengthDescriptorKernel(
            heapBase, state, target, objectCell, object, lengthKey, valueCell,
            writableCell, enumerableCell, configurableCell, getterCell, setterCell);
        if (objectType === RecordLayout.HEAP_TYPE_BUFFER_VIEW &&
                bufferViewKind(heapBase, object) !== BUFFER_KIND_ARRAY_BUFFER) {
            var viewIndex = propertyKeyIndexKernel(heapBase, key);
            if (viewIndex >= 0) {
                if (viewIndex >= bufferViewLength(heapBase, object)) return DEFINE_PROPERTY_REJECTED;
                var viewWritable = 0, viewEnumerable = 0, viewConfigurable = 0;
                if (writableCell !== 0) viewWritable = valueCellTruthyKernel(heapBase, writableCell);
                if (enumerableCell !== 0) viewEnumerable = valueCellTruthyKernel(heapBase, enumerableCell);
                if (configurableCell !== 0) viewConfigurable = valueCellTruthyKernel(heapBase, configurableCell);
                if (indexedViewDescriptorAllowedKernel(accessorDescriptor, writableCell, viewWritable,
                        enumerableCell, viewEnumerable, configurableCell, viewConfigurable) === 0) return DEFINE_PROPERTY_REJECTED;
                if (valueCell !== 0) {
                    var kind = bufferViewKind(heapBase, object);
                    if (kind === BUFFER_KIND_NATIVE) kind = BUFFER_KIND_UINT8;
                    var pointer = bufferBackingPointer(heapBase, bufferViewBacking(heapBase, object));
                    if (pointer === 0) return 0;
                    pointer = pointer + bufferViewOffset(heapBase, object) + viewIndex * typedArrayElementBytesKernel(kind);
                    if (writeTypedArrayElementKernel(pointer, kind, valueCell) === 0) return 0;
                }
                setValueCellReference(target, object);
                return 1;
            }
        }
        /* Use the same guarded lookup as Get/Put and descriptor reads. A
         * definition must not rescan an ordinary object's insertion list;
         * packed storage and linked exotic storage are selected by the
         * shared operation. Descriptor normalization has already completed,
         * so no callback can invalidate the resulting entry in this phase. */
        var existingProperty = findOwnPropertyEntryKernel(heapBase, state, object, key);
        var property = existingProperty;
        var existingDescriptor = 0;
        var attributes = 0;
        if (existingProperty !== 0) {
            existingDescriptor = ownPropertyEntryDescriptorKernel(heapBase, object, existingProperty);
            attributes = propertyDescriptorAttributes(0, existingDescriptor);
        }
        var exists = existingProperty;
        var oldValueCell = 0, mappedArgument = 0;
        if (valueCell !== 0 && existingProperty !== 0 && isLegacyArgumentsDescriptorKernel(
                heapBase, existingDescriptor, stringSupport) !== 0 &&
                legacyFunctionInvocationKernel(heapBase, state, object) !== 0) {
            return DEFINE_PROPERTY_REJECTED;
        }
        if (existingProperty !== 0) oldValueCell = propertyDescriptorValueCell(0, existingDescriptor);
        var legacyCallerProperty = 0;
        if (existingProperty !== 0) legacyCallerProperty = isLegacyCallerDescriptorKernel(heapBase,
                existingDescriptor, stringSupport);
        if (legacyCallerProperty !== 0) {
            oldValueCell = engineScratchRightAddress(heapBase, state);
            legacyFunctionCallerKernel(heapBase, state, object, oldValueCell);
        }
        var stringKind = stringVirtualPropertyKindKernel(heapBase, object, key, stringSupport);
        if (stringKind !== 0) {
            exists = 1;
            attributes = virtualPropertyAttributesKernel(stringKind, 0);
            oldValueCell = engineScratchRightAddress(heapBase, state);
            if (stringVirtualPropertyValueKernel(heapBase, state, oldValueCell, object,
                    key, stringSupport, stringKind) === 0) return 2;
        }
        if (arrayIndex !== -1) {
            var elements = arrayElements(heapBase, object);
            var oldLength = arrayLength(heapBase, object);
            if (unsignedWordLessKernel(arrayIndex, oldLength) === 0 && arrayReserved(heapBase, object) === 0) {
                var lengthEntry = findOwnPropertyEntryKernel(heapBase, state, object, lengthKey);
                if (lengthEntry !== 0 && (ownPropertyEntryAttributesKernel(heapBase, object,
                        lengthEntry) & PropertyAttributes.WRITABLE) === 0) return DEFINE_PROPERTY_REJECTED;
            }
            if (existingProperty === 0 && arrayIndex >= 0 && arrayIndex < vectorLength(heapBase, elements)) {
                var denseCell = vectorCellAddress(heapBase, elements, arrayIndex);
                if (valueCellTag(0, denseCell) !== 0) {
                    exists = 1;
                    oldValueCell = denseCell;
                    attributes = virtualPropertyAttributesKernel(VirtualPropertyKind.INDEXED_ELEMENT, 0);
                }
            }
            if (exists !== 0 && (attributes & PropertyAttributes.ACCESSOR) === 0) {
                mappedArgument = argumentsMappedCellKernel(heapBase, object, arrayIndex);
                if (mappedArgument !== 0) oldValueCell = mappedArgument;
            }
        }
        var present = descriptorPresenceKernel(valueCell, writableCell, enumerableCell,
            configurableCell, getterCell, setterCell);
        var requested = descriptorRequestedAttributesCellsKernel(heapBase, writableCell, enumerableCell, configurableCell);
        var mismatches = 0;
        if (exists !== 0 && (attributes & PropertyAttributes.CONFIGURABLE) === 0) {
            if ((attributes & PropertyAttributes.ACCESSOR) !== 0) {
                if (getterCell !== 0 && sameValueCellsKernel(heapBase, getterCell,
                        oldValueCell) === 0) {
                    mismatches = mismatches | DescriptorFields.GET;
                }
                if (setterCell !== 0 && setter !== ownPropertyEntrySetterKernel(heapBase, object, existingProperty)) {
                    mismatches = mismatches | DescriptorFields.SET;
                }
            } else if ((attributes & PropertyAttributes.WRITABLE) === 0 && valueCell !== 0 &&
                    sameValueCellsKernel(heapBase, valueCell,
                        oldValueCell) === 0) {
                mismatches = mismatches | DescriptorFields.VALUE;
            }
        }
        var extensible = 1;
        if (exists === 0) extensible = objectIsExtensibleKernel(heapBase, object);
        attributes = ordinaryDescriptorDecisionKernel(exists, extensible,
            attributes, present, requested, mismatches);
        if (attributes < 0) return DEFINE_PROPERTY_REJECTED;
        if (stringKind !== 0) {
            setValueCellReference(target, object);
            return 1;
        }
        if (oldValueCell !== 0) {
            var savedOldValue = engineScratchRightAddress(heapBase, state);
            copyValueCell(savedOldValue, oldValueCell);
            oldValueCell = savedOldValue;
        }
        /* Descriptor and target may be the same object. Appending can move
         * and retire its backing, so preserve the value before doing so. No
         * collection or guest callback occurs inside the append operation. */
        if (valueCell !== 0) {
            var savedDescriptorValue = engineScratchLeftAddress(heapBase, state);
            copyValueCell(savedDescriptorValue, valueCell);
            valueCell = savedDescriptorValue;
        }
        if (arrayIndex !== -1) {
            if (mappedArgument !== 0 && (accessorDescriptor !== 0 ||
                    (writableCell !== 0 && (requested & PropertyAttributes.WRITABLE) === 0))) {
                if (detachArgumentMappingKernel(heapBase, state, object, arrayIndex) === 0) return 2;
            }
        }
        /* Validation above permits only no-op redefinitions of this shared
         * immutable property. Do not copy the live caller into its backing. */
        if (legacyCallerProperty !== 0) {
            copyValueCell(target, objectCell);
            return 1;
        }
        property = existingProperty;
        if (property === 0) {
            property = appendOwnPropertyEntryKernel(
                heapBase, state, object, key, attributes);
            if (property === 0) return 2;
        }
        /* Appending may replace packed storage. Resolve the committed entry
         * once, after that possible mutation; no callback/collection occurs
         * while consuming its descriptor fields below. */
        var committedDescriptor = ownPropertyEntryDescriptorKernel(heapBase, object, property);
        var destination = propertyDescriptorValueCell(0, committedDescriptor);
        var previousAttributes = propertyDescriptorAttributes(0, committedDescriptor);
        if (existingProperty === 0 ||
                ((previousAttributes ^ attributes) & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
            setValueCellUndefined(destination);
            setPropertyDescriptorSetter(0, committedDescriptor, 0);
        }
        if ((attributes & PropertyAttributes.ACCESSOR) === 0 && oldValueCell !== 0 &&
                (existingProperty === 0 || mappedArgument !== 0)) copyValueCell(destination, oldValueCell);
        setPropertyDescriptorAttributes(0, committedDescriptor, attributes);
        if ((attributes & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) {
            if (getterCell !== 0) {
                if (getter === 0) setValueCellUndefined(destination);
                else setValueCellReference(destination, getter);
            }
            if (setterCell !== 0) setPropertyDescriptorSetter(0, committedDescriptor, setter);
        } else if (valueCell !== 0) copyValueCell(destination, valueCell);
        if (mappedArgument !== 0 && valueCell !== 0) copyValueCell(mappedArgument, valueCell);
        if (arrayIndex !== -1) {
            var finalElements = arrayElements(heapBase, object);
            if (unsignedWordLessKernel(arrayIndex, arrayLength(heapBase, object)) === 0) setArrayLength(heapBase, object, arrayIndex + 1);
            if (arrayIndex >= 0 && arrayIndex < vectorLength(heapBase, finalElements)) setValueCellTag(0, vectorCellAddress(heapBase, finalElements, arrayIndex), 0);
        }
        /* Lookup caches hold owner/entry references and read current flags
         * and values on use. Appending invalidates through the storage epoch;
         * redefining an existing slot needs no global cache flush. */
        copyValueCell(target, objectCell);
        return 1;
    }

    function findNativeCatchFrameKernel(heapBase, frame) {
        var catchFrame = frame;
        var catchHandler = frameHandler(heapBase, catchFrame);
        var nativeUnwindValid = 1;
        while (catchHandler === 0) {
            var nextCatchFrame = frameCaller(heapBase, catchFrame);
            if (nextCatchFrame === 0) {
                nativeUnwindValid = 0;
                catchHandler = -1;
            } else {
                var unwindFlags = recordFlags(heapBase, catchFrame);
                if (unwindFlags !== FRAME_FLAG_NATIVE_CALL) {
                    if (unwindFlags !== FRAME_FLAG_NATIVE_CONSTRUCT) {
                        if (unwindFlags !== FRAME_FLAG_INDIRECT_EVAL_COMPILE &&
                                unwindFlags !== FRAME_FLAG_FUNCTION_COMPILE &&
                                unwindFlags !== FRAME_FLAG_DIRECT_EVAL_COMPILE) {
                            nativeUnwindValid = 0;
                        }
                    }
                }
                catchFrame = nextCatchFrame;
                catchHandler = frameHandler(heapBase, catchFrame);
            }
        }
        if (nativeUnwindValid === 0) return 0;
        return catchFrame;
    }

    function unwindExceptionKernel(heapBase, state, frame, throwSource) {
        var catchFrame = findNativeCatchFrameKernel(heapBase, frame);
        if (catchFrame === 0) return 0;
        return enterExceptionHandlerKernel(heapBase, state, frame, catchFrame, throwSource, 0);
    }

    function enterExceptionHandlerKernel(heapBase, state, frame, catchFrame,
            throwSource, preparedEnvironment) {
        var catchHandler = frameHandler(heapBase, catchFrame);
        var catchEnvironment = handlerEnvironment(
            heapBase, catchHandler);
        var catchBindingSlot = handlerBindingSlot(
            heapBase, catchHandler) | 0;
        var catchDestination = 0;
        if ((recordFlags(heapBase, catchHandler) & RecordLayout.HANDLER_LEXICAL_BINDING_FLAG) !== 0) {
            if (preparedEnvironment !== 0) catchEnvironment = preparedEnvironment;
            else {
                var scopedProgram = frameProgram(heapBase, catchFrame);
                var scopedConstants = executionProgramConstantsKernel(heapBase, state, scopedProgram);
                if (scopedConstants === 0) return 0;
                var scopedNameCell = vectorCellAddress(heapBase, scopedConstants, catchBindingSlot);
                if (valueCellTag(0, scopedNameCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
                var scopedName = valueCellReference(0, scopedNameCell);
                catchEnvironment = allocateCatchEnvironmentKernel(
                    heapBase, state, catchEnvironment, scopedName, throwSource);
                if (catchEnvironment === 0) return 0;
            }
            catchDestination = environmentCellAddress(heapBase, catchEnvironment, 0);
        } else if (catchBindingSlot >= 0) {
            if (catchEnvironment === 0) return 0;
            if (catchBindingSlot >= environmentCount(
                    heapBase, catchEnvironment)) return 0;
            catchDestination = environmentCellAddress(
                heapBase, catchEnvironment, catchBindingSlot);
        } else {
            var catchProgram = frameProgram(heapBase, catchFrame);
            var catchConstants = executionProgramConstantsKernel(
                heapBase, state, catchProgram);
            if (catchConstants === 0) return 0;
            var catchNameCell = vectorCellAddress(
                heapBase, catchConstants, -catchBindingSlot - 1);
            if (valueCellTag(0, catchNameCell) !==
                    RecordLayout.VALUE_TAG_REFERENCE) return 0;
            var catchName = valueCellReference(0, catchNameCell);
            var catchGlobal = contextGlobal(
                heapBase, frameContext(heapBase, catchFrame));
            var catchProperty = lastOwnPropertyEntryKernel(heapBase, catchGlobal);
            while (catchProperty !== 0) {
                if (stringKeysEqualKernel(
                        heapBase, ownPropertyEntryKeyKernel(heapBase, catchGlobal, catchProperty),
                        catchName) === 1) {
                    catchDestination = ownPropertyEntryValueCellKernel(heapBase, catchGlobal, catchProperty);
                    catchProperty = 0;
                } else {
                    catchProperty = previousOwnPropertyEntryKernel(heapBase, catchGlobal, catchProperty);
                }
            }
            if (catchDestination === 0) {
                var newCatchProperty = appendOwnPropertyEntryKernel(
                    heapBase, state, catchGlobal, catchName, DEFAULT_PROPERTY_ATTRIBUTES);
                if (newCatchProperty === 0) return 0;
                catchDestination = ownPropertyEntryValueCellKernel(
                    heapBase, catchGlobal, newCatchProperty);
            }
        }
        copyValueCell(catchDestination, throwSource);
        setFrameHandler(heapBase, catchFrame,
            handlerNext(heapBase, catchHandler));
        setFrameEnvironment(
            heapBase, catchFrame, catchEnvironment);
        var discardedFrame = frame;
        while (discardedFrame !== catchFrame) {
            var nextUnwindFrame = frameCaller(heapBase, discardedFrame);
            var discardedContext = frameContext(
                heapBase, discardedFrame);
            var restoredDiscardedContext = restoreContextActiveFrameKernel(
                heapBase, discardedContext, nextUnwindFrame);
            setRecordType(heapBase, discardedFrame, RecordLayout.HEAP_TYPE_FREE);
            setFrameProgram(heapBase, discardedFrame,
                engineFreeFrame(heapBase, state));
            setEngineFreeFrame(heapBase, state, discardedFrame);
            discardedFrame = nextUnwindFrame;
        }
        setFramePC(
            heapBase, catchFrame, handlerTarget(heapBase, catchHandler));
        setEngineCurrentFrame(heapBase, state, catchFrame);
        var catchContext = frameContext(heapBase, catchFrame);
        setContextActiveFrame(heapBase, catchContext, catchFrame);
        return 1;
    }

    /* Generic exits have no callable rejection detail. Set this on the cold
     * exit path rather than clearing diagnostic state on every opcode. Calls
     * and explicit numeric failures use the detail-preserving entry below. */
    function unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions) {
        setEngineCallRejectReason(heapBase, state, CALL_REJECT_NONE);
        return unsupportedDiagnosticExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
    }

    function unsupportedDiagnosticExitKernel(heapBase, state, frame, pc, opcode,
                                   instructions) {
        setEngineExitReason(heapBase, state, EXIT_UNSUPPORTED);
        setEnginePC(heapBase, state, pc);
        setEngineResult(heapBase, state, opcode);
        setEngineInstructions(heapBase, state, instructions);
        setFramePC(heapBase, frame, pc);
        return EXIT_UNSUPPORTED;
    }

    /* Cold failure reporting uses libc-owned scratch, never a guest allocation
     * or a formatter running inside the failed interpreter. */
    function diagnosticFilenameKernel(heapBase, source, mallocPointer) {
        var length = stringLength(heapBase, source);
        var pointer = callNativeI32(mallocPointer, length * 3 + 1);
        if (pointer === 0) return 0;
        var index = 0;
        var out = pointer;
        while (index < length) {
            var code = stringCharacterCodeUnit(heapBase, source, index) & 65535;
            if (code >= DiagnosticLayout.SURROGATE_HIGH_START && code <= DiagnosticLayout.SURROGATE_HIGH_END) {
                var low = 0;
                if (index + 1 < length) low = stringCharacterCodeUnit(heapBase, source, index + 1) & 65535;
                if (low >= DiagnosticLayout.SURROGATE_LOW_START && low <= DiagnosticLayout.SURROGATE_LOW_END) {
                    code = DiagnosticLayout.SUPPLEMENTARY_START +
                        ((code - DiagnosticLayout.SURROGATE_HIGH_START) << DiagnosticLayout.SURROGATE_SHIFT) +
                        low - DiagnosticLayout.SURROGATE_LOW_START;
                    index = index + 1;
                } else code = DiagnosticLayout.REPLACEMENT_CHARACTER;
            } else if (code >= DiagnosticLayout.SURROGATE_LOW_START && code <= DiagnosticLayout.SURROGATE_LOW_END) {
                code = DiagnosticLayout.REPLACEMENT_CHARACTER;
            }
            if (code < DiagnosticLayout.UTF8_SINGLE_LIMIT) {
                storeRaw8(out, code); out = out + 1;
            } else if (code < DiagnosticLayout.UTF8_PAIR_LIMIT) {
                storeRaw8(out, DiagnosticLayout.UTF8_PAIR_PREFIX | (code >> DiagnosticLayout.UTF8_PAYLOAD_BITS));
                storeRaw8(out + 1, DiagnosticLayout.UTF8_CONTINUATION | (code & DiagnosticLayout.UTF8_PAYLOAD_MASK)); out = out + 2;
            } else if (code >= DiagnosticLayout.SUPPLEMENTARY_START) {
                storeRaw8(out, DiagnosticLayout.UTF8_QUAD_PREFIX | (code >> (3 * DiagnosticLayout.UTF8_PAYLOAD_BITS)));
                storeRaw8(out + 1, DiagnosticLayout.UTF8_CONTINUATION | ((code >> (2 * DiagnosticLayout.UTF8_PAYLOAD_BITS)) & DiagnosticLayout.UTF8_PAYLOAD_MASK));
                storeRaw8(out + 2, DiagnosticLayout.UTF8_CONTINUATION | ((code >> DiagnosticLayout.UTF8_PAYLOAD_BITS) & DiagnosticLayout.UTF8_PAYLOAD_MASK));
                storeRaw8(out + 3, DiagnosticLayout.UTF8_CONTINUATION | (code & DiagnosticLayout.UTF8_PAYLOAD_MASK)); out = out + 4;
            } else {
                storeRaw8(out, DiagnosticLayout.UTF8_TRIPLE_PREFIX | (code >> (2 * DiagnosticLayout.UTF8_PAYLOAD_BITS)));
                storeRaw8(out + 1, DiagnosticLayout.UTF8_CONTINUATION | ((code >> DiagnosticLayout.UTF8_PAYLOAD_BITS) & DiagnosticLayout.UTF8_PAYLOAD_MASK));
                storeRaw8(out + 2, DiagnosticLayout.UTF8_CONTINUATION | (code & DiagnosticLayout.UTF8_PAYLOAD_MASK)); out = out + 3;
            }
            index = index + 1;
        }
        storeRaw8(out, 0);
        return pointer;
    }

    /* The debug header owns ordinary traced arrays of bounded triple pages.
     * Return the PC cell; line/column immediately follow in the same page. */
    function programDebugLocationCellKernel(heapBase, entries, index) {
        var pages = valueCellReference(0, vectorCellAddress(
            heapBase, entries, DiagnosticLayout.LOCATIONS));
        var page = valueCellReference(0, vectorCellAddress(heapBase,
            arrayElements(heapBase, pages), index >>> DiagnosticLayout.PAGE_LOCATION_SHIFT));
        return vectorCellAddress(heapBase, arrayElements(heapBase, page),
            (index & DiagnosticLayout.PAGE_LOCATION_MASK) * DiagnosticLayout.LOCATION_WORDS);
    }

    function reportGuestStackKernel(heapBase, state, dprintfPointer, format, unknown) {
        var services = enginePlatformServices(heapBase, state);
        var mallocPointer = platformMallocPointer(heapBase, services);
        var freePointer = platformFreePointer(heapBase, services);
        if (mallocPointer === 0 || freePointer === 0) return 0;
        var frame = engineCurrentFrame(heapBase, state);
        var depth = 0;
        while (frame >= RecordLayout.HEAP_FIRST_RECORD && depth < DiagnosticLayout.MAX_FRAMES) {
            var program = frameProgram(heapBase, frame);
            var pc = frameSavedPC(heapBase, frame);
            var debug = programDebugReference(heapBase, program);
            var filename = unknown;
            var line = 0;
            var column = 0;
            var ownedFilename = 0;
            if (debug !== 0 && recordType(heapBase, debug) === RecordLayout.HEAP_TYPE_ARRAY) {
                var entries = arrayElements(heapBase, debug);
                var length = vectorLength(heapBase, entries);
                if (length > DiagnosticLayout.LOCATION_COUNT) {
                    var fileCell = vectorCellAddress(heapBase, entries, DiagnosticLayout.FILENAME);
                    if (valueCellTag(0, fileCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                        var file = valueCellReference(0, fileCell);
                        if (recordType(heapBase, file) === RecordLayout.HEAP_TYPE_STRING) {
                            ownedFilename = diagnosticFilenameKernel(heapBase, file, mallocPointer);
                            if (ownedFilename !== 0) filename = ownedFilename;
                        }
                    }
                    line = valueCellInt32(0, vectorCellAddress(heapBase, entries, DiagnosticLayout.DEFAULT_LINE));
                    column = valueCellInt32(0, vectorCellAddress(heapBase, entries, DiagnosticLayout.DEFAULT_COLUMN));
                    var first = 0;
                    var end = valueCellInt32(0, vectorCellAddress(
                        heapBase, entries, DiagnosticLayout.LOCATION_COUNT));
                    /* Floor lookup of the last statement boundary <= pc. */
                    while (first < end) {
                        var middle = (first + end) >>> 1;
                        var position = programDebugLocationCellKernel(heapBase, entries, middle);
                        if (valueCellInt32(0, position) <= pc) first = middle + 1;
                        else end = middle;
                    }
                    if (first > 0) {
                        var selected = programDebugLocationCellKernel(heapBase, entries, first - 1);
                        line = valueCellInt32(0, valueCellAddress(0, selected, DiagnosticLayout.LOCATION_LINE));
                        column = valueCellInt32(0, valueCellAddress(0, selected, DiagnosticLayout.LOCATION_COLUMN));
                    }
                }
            }
            var written = callNativeI32(dprintfPointer, 2, format, filename, line, column, pc);
            if (ownedFilename !== 0) { var released = callNativeI32(freePointer, ownedFilename); }
            var caller = frameCaller(heapBase, frame);
            if (caller === frame) return depth;
            frame = caller;
            depth = depth + 1;
        }
        return depth;
    }

    function releaseNativeCachedFramesKernel(heapBase, state) {
        var cachedFrame = engineFreeFrame(heapBase, state);
        var releasedFrames = 0;
        setEngineFreeFrame(heapBase, state, 0);
        while (cachedFrame !== 0) {
            var nextCachedFrame = frameProgram(heapBase, cachedFrame);
            setRecordFlags(heapBase, cachedFrame, 0);
            cachedFrame = nextCachedFrame;
            releasedFrames = releasedFrames + 1;
        }
        return releasedFrames;
    }

    function rebuildNativeAllocatorKernel(heapBase, state, heapBump) {
        var address = RecordLayout.HEAP_FIRST_RECORD;
        var clearedIndex = clearNativeFreeIndexKernel(heapBase, state);
        setEngineNativeFreeRegion(heapBase, state, 0);
        var tailBump = heapBump;
        var liveBytes = 0;
        var externalBytes = 0;
        while (address < heapBump) {
            var size = recordSize(heapBase, address);
            var type = recordType(heapBase, address);
            if (type === RecordLayout.HEAP_TYPE_FREE) {
                if (recordFlags(heapBase, address) === 0) {
                    if (address + size === heapBump) {
                        tailBump = address;
                    } else if (size >= RecordLayout.MIN_NATIVE_REGION_BYTES) {
                        var insertedRegion = insertNativeFreeRegionKernel(heapBase, state, address);
                    }
                }
            } else {
                liveBytes = liveBytes + size;
                if (type === RecordLayout.HEAP_TYPE_BUFFER_BACKING) {
                    if ((recordFlags(heapBase, address) & RecordLayout.BUFFER_BACKING_EXTERNAL_FLAG) !== 0) {
                        externalBytes = externalBytes + bufferBackingLength(heapBase, address);
                    }
                }
            }
            address = address + size;
        }
        setEngineNativeRegionEnd(heapBase, state, 0);
        setEngineExternalBufferBytes(heapBase, state, externalBytes);
        var externalThreshold = refreshExternalBufferThresholdKernel(heapBase, state);
        setEngineNativeTailBump(heapBase, state, tailBump);
        setEngineNativeRegionActive(heapBase, state, 0);
        setEngineNativeRetiredRegion(heapBase, state, 0);
        setEngineHeapBump(heapBase, state, tailBump);
        setEngineHeapLimit(heapBase, state,
                           engineNativeTailLimit(heapBase, state));
        /* The free-region head is published in engine state. Return actual
         * occupied storage for pressure policy: subtracting only this sweep's
         * newly reclaimed bytes incorrectly counts older holes as live. */
        return liveBytes;
    }

    function formatDoubleStringKernel(
            heapBase, platformServices, sourceCell, destination, format) {
        var low = load32(sourceCell + RecordLayout.VALUE_CELL_LOW);
        var high = load32(sourceCell + RecordLayout.VALUE_CELL_HIGH);
        var absoluteHigh = high & IEEE754_ABSOLUTE_MASK;
        if (absoluteHigh === 0) {
            if (low === 0) {
                storeRaw8(destination, 48);
                storeRaw8(destination + 1, 0);
                return 1;
            }
        }
        if ((absoluteHigh & IEEE754_EXPONENT_MASK) ===
                IEEE754_EXPONENT_MASK) {
            var mantissaHigh = absoluteHigh & 1048575;
            var isNaN = 0;
            if (mantissaHigh !== 0) isNaN = 1;
            if (low !== 0) isNaN = 1;
            if (isNaN === 1) {
                storeNativeCString(destination, "NaN");
                return "NaN".length;
            }
            var infinityIndex = 0;
            if (high < 0) {
                storeRaw8(destination, "-".charCodeAt(0));
                infinityIndex = 1;
            }
            var infinityDestination = destination + infinityIndex;
            storeNativeCString(infinityDestination, "Infinity");
            return infinityIndex + "Infinity".length;
        }
        var snprintfPointer = platformSnprintfPointer(
            heapBase, platformServices);
        if (snprintfPointer === 0) return -1;
        return callNativeI32(
            snprintfPointer, destination, 48, format, low, high);
    }

    /* Hints are numeric insertion-order slots, not heap pointers. Their use
     * always validates the current live storage/key. Keep explicit reset at
     * existing collection/context boundaries without any weak-reference use. */
    function clearNativePropertyCacheKernel(heapBase, state) {
        var cacheIndex = 0;
        while (cacheIndex < RecordLayout.PROPERTY_CACHE_ENTRY_COUNT) {
            setPropertyCachePrimarySlot(heapBase, state, cacheIndex, 0);
            setPropertyCacheSecondarySlot(heapBase, state, cacheIndex, 0);
            cacheIndex = cacheIndex + 1;
        }
        return 0;
    }

    /* A collision, deletion, compaction, different layout or collection cannot
     * produce a false hit: check the current storage bounds and actual key.
     * Descriptor attributes and value are resolved afresh by the caller. */
    function validOwnPropertySlotHintKernel(heapBase, entry, storage, key) {
        if (storage === 0) return 0;
        if (entry <= 0) return 0;
        if (entry > propertyStorageLength(heapBase, storage)) return 0;
        var storedKey = propertyStorageKeyAt(heapBase, storage, entry - 1);
        if (storedKey === key) return entry;
        if (storedKey !== 0 && stringKeysEqualKernel(heapBase, storedKey, key) === 1) return entry;
        return 0;
    }

    function hintedOwnPropertyEntryKernel(heapBase, state, index, storage, key) {
        var primary = propertyCachePrimarySlot(heapBase, state, index);
        var property = validOwnPropertySlotHintKernel(heapBase, primary, storage, key);
        if (property !== 0) return property;
        /* A key commonly occupies different slots in different layouts.
         * Keep a second validated hint rather than evicting each layout on
         * every alternating access. Neither hint retains a heap reference. */
        var secondary = propertyCacheSecondarySlot(heapBase, state, index);
        if (secondary !== primary) {
            property = validOwnPropertySlotHintKernel(heapBase, secondary, storage, key);
            if (property !== 0) {
                setPropertyCacheSecondarySlot(heapBase, state, index, primary);
                setPropertyCachePrimarySlot(heapBase, state, index, property);
                return property;
            }
        }
        return 0;
    }

    /* Cache successful own slots, never missing properties or prototype chains.
     * Every lookup observes current shadowing, descriptors and prototypes. */
    function findCachedOwnObjectPropertyKernel(heapBase, state, object, key, minimumProperties) {
        /* Content addressing lets freshly constructed but equal computed
         * keys reuse entries. A collision is verified by exact equality. */
        var hash = stringKeyHashKernel(heapBase, key);
        var index = hash & (RecordLayout.PROPERTY_CACHE_ENTRY_COUNT - 1);
        var head = objectPropertyHead(heapBase, object);
        var property = hintedOwnPropertyEntryKernel(heapBase, state, index, head, key);
        if (property !== 0) return property;
        property = indexedOwnObjectPropertyKernel(heapBase, state, object, key, hash, minimumProperties);
        if (property !== 0) {
            setPropertyCacheSecondarySlot(heapBase, state, index,
                propertyCachePrimarySlot(heapBase, state, index));
            setPropertyCachePrimarySlot(heapBase, state, index, property);
            return property;
        }
        return 0;
    }

    /* A modular 32-bit microsecond clock is sufficient for individual GC
     * phases. Subtract readings with signed wrap; each phase must be shorter
     * than half the clock period. No guest allocation or host VM call occurs.
     * gettimeofday is already supplied by the platform service table. */
    function nativeCollectorClockKernel(heapBase, state, platformServices) {
        var clockPointer = platformGettimeofdayPointer(
            heapBase, platformServices);
        if (clockPointer === 0) return 0;
        var timeval = engineScratchLeftAddress(heapBase, state);
        if (callNativeI32(clockPointer, timeval, 0) !== 0) return 0;
        return (engineClockSeconds(heapBase, state) *
            MICROSECONDS_PER_SECOND + engineClockMicroseconds(heapBase, state)) | 0;
    }

    /* A no-progress retry needs a contiguous span after collection. Retain
     * amortized growth here; the placement policy, rather than a tiny growth
     * increment, protects large spans from interleaved small allocations. */
    function growNativeHeapLimitKernel(heapBase, state, growthBytes) {
        var currentTailLimit = engineNativeTailLimit(heapBase, state);
        var maximumTailLimit = engineNativeMaximumLimit(heapBase, state);
        if (currentTailLimit >= maximumTailLimit) return 0;
        if (growthBytes < MINIMUM_HEAP_GROWTH_BYTES) {
            growthBytes = MINIMUM_HEAP_GROWTH_BYTES;
        }
        var grownTailLimit = currentTailLimit + growthBytes;
        if (grownTailLimit > maximumTailLimit) {
            grownTailLimit = maximumTailLimit;
        } else if (grownTailLimit < currentTailLimit) {
            grownTailLimit = maximumTailLimit;
        }
        setEngineNativeTailLimit(heapBase, state, grownTailLimit);
        setEngineHeapLimit(heapBase, state, grownTailLimit);
        return 1;
    }

    /* Logical allocation budget, not the address reservation or a request
     * to discard pages. Reusable interior holes already provide headroom.
     * A shrinking live graph must be allowed to lower this budget as well
     * as raise it; otherwise an earlier peak grants permanent extra tail. */
    function postCollectionHeapLimitKernel(tailBump, liveBytes, maximum) {
        var headroom = liveBytes >> 1;
        if (headroom < RecordLayout.GC_MINIMUM_HEADROOM_BYTES) {
            headroom = RecordLayout.GC_MINIMUM_HEADROOM_BYTES;
        }
        var limit = RecordLayout.HEAP_FIRST_RECORD + liveBytes + headroom;
        if (limit < tailBump) limit = tailBump;
        if (limit > maximum) limit = maximum;
        return limit;
    }

    /* Keep reclaimed-region selection inside the compiled engine.  A guest
     * program can execute millions of bytecodes between observable yields;
     * returning to the host every time one fragmented arena is consumed both
     * violates the self-hosting boundary and forces unnecessary collections.
     * Free records use their otherwise-unused mark word as a transient next
     * link while ownership belongs to this dispatcher. */
    function executeInterpreterTransitionsKernel(heapBase, frame, platformServices,
            arrayLengthKey, arrayPrototype, stringSupport, budget, state) {
        var reason = NATIVE_INTERNAL_RESUME;
        var completed = 0;
        /* Reload dispatch locals only for a cold exceptional transition. No
         * per-opcode flag, host callback or recursive native stack growth. */
        while (reason === NATIVE_INTERNAL_RESUME) {
            reason = interpreterKernel(heapBase, frame, platformServices,
                arrayLengthKey, arrayPrototype, stringSupport, budget, state);
            var count = engineInstructions(heapBase, state);
            completed = completed + count;
            budget = budget - count;
            frame = engineCurrentFrame(heapBase, state);
        }
        setEngineInstructions(heapBase, state, completed);
        return reason;
    }

    function nativeExecutionKernel(heapBase, frame, platformServices,
                                   arrayLengthKey, arrayPrototype,
                                   stringSupport, budget, state) {
        /* Frame zero selects the allocation service, not bytecode execution.
         * In that entry mode budget is the requested aligned span size. The
         * service never collects or touches instruction/frame state, so a
         * portable constructor can reserve storage before publishing roots. */
        if (frame === 0) return reservePortableRecordKernel(heapBase, state, budget);
        /* Negative requests encode a record type; the remaining six words
         * are aligned size and four initial payload words. This is the same
         * non-collecting allocator transaction, with clearing/initialization
         * inside it rather than a second JS/FFI round trip. Positive frame
         * values remain ordinary bytecode frame references. */
        if (frame < 0) return initializePortableRecordKernel(heapBase, state,
            0 - frame, platformServices, arrayLengthKey, arrayPrototype,
            stringSupport, budget);
        if (engineNativeRegionActive(heapBase, state) === 0) {
            if (engineNativeFreeRegion(heapBase, state) !== 0) {
                var entryArena = activateNativeFreeRegionKernel(
                    heapBase, state, FREE_RECORD_HEADER_BYTES, 0);
            }
        }
        var reason = executeInterpreterTransitionsKernel(
            heapBase, frame, platformServices, arrayLengthKey,
            arrayPrototype, stringSupport, budget, state);
        var instructionsCompleted = engineInstructions(heapBase, state);
        budget = budget - instructionsCompleted;
        var collectionEnabled = engineGCStackBase(heapBase, state) !== 0;
        var collectionCanResume = collectionEnabled;
        var collectionJustRan = 0;
        var collectionFailed = 0;
        while (collectionCanResume === 1) {
            if (reason !== Exit.UNSUPPORTED) {
                collectionCanResume = 0;
            } else if (engineAllocationFailed(heapBase, state) === 0) {
                collectionCanResume = 0;
            } else {
            var shouldCollect = 1;
            if (collectionJustRan === 1) {
                if (engineInstructions(heapBase, state) === 0) {
                    /* An instruction that still cannot allocate immediately
                     * after collection needs a larger logical heap. The
                     * reservation is unchanged, so references never move. */
                    var currentTailLimit = engineNativeTailLimit(
                        heapBase, state);
                    var maximumTailLimit = engineNativeMaximumLimit(
                        heapBase, state);
                    shouldCollect = 0;
                    var externalExhausted = engineExternalBufferRequest(heapBase, state) >
                        maximumTailLimit - engineExternalBufferBytes(heapBase, state);
                    if (externalExhausted || currentTailLimit >= maximumTailLimit) {
                        collectionCanResume = 0;
                    } else {
                        var retryLimitGrowth = growNativeHeapLimitKernel(heapBase, state,
                            engineAllocationRequestBytes(heapBase, state));
                        setEngineAllocationFailed(heapBase, state, 0);
                        collectionJustRan = 0;
                        frame = engineCurrentFrame(heapBase, state);
                        reason = executeInterpreterTransitionsKernel(
                            heapBase, frame, platformServices, arrayLengthKey,
                            arrayPrototype, stringSupport, budget, state);
                        instructionsCompleted = instructionsCompleted +
                            engineInstructions(heapBase, state);
                        budget = budget - engineInstructions(heapBase, state);
                    }
                }
            }
            if (shouldCollect === 1) {
            var collectionStarted = nativeCollectorClockKernel(
                heapBase, state, platformServices);
            /* interpreterKernel can enter one or more guest callees before an
             * allocation exit. The wrapper's incoming frame is then only the
             * bottom of that call chain; the engine state owns the
             * authoritative suspended frame which collection must retain and
             * from which execution resumes. */
            frame = engineCurrentFrame(heapBase, state);
            var collectionBump = engineNativeTailBump(heapBase, state);
            if (engineNativeRegionActive(heapBase, state) === 0) {
                /* Pressure exits normally publish this in reserveAllocation.
                 * A diagnostic safepoint can collect before such an exit. */
                collectionBump = engineHeapBump(heapBase, state);
                setEngineNativeTailBump(heapBase, state, collectionBump);
            }
            /* An active interior arena has an allocated prefix followed by an
             * unpublished suffix. The collector walks the complete record
             * graph up to collectionBump, so materialize that suffix before
             * dropping allocator ownership. Otherwise stale payload bytes at
             * the native bump cursor are misread as record headers and the
             * subsequent sweep can reclaim unrelated live objects. */
            if (engineNativeRegionActive(heapBase, state) !== 0) {
                var collectionRegionRemainder = engineHeapBump(
                    heapBase, state);
                var collectionRegionRemainderBytes =
                    engineNativeRegionEnd(heapBase, state) -
                    collectionRegionRemainder;
                if (collectionRegionRemainderBytes >=
                        FREE_RECORD_HEADER_BYTES) {
                    setRecordType(heapBase, collectionRegionRemainder,
                                  RecordLayout.HEAP_TYPE_FREE);
                    setRecordSize(heapBase, collectionRegionRemainder,
                                  collectionRegionRemainderBytes);
                    setRecordMark(heapBase, collectionRegionRemainder, 0);
                    setRecordFlags(heapBase, collectionRegionRemainder, 0);
                }
            }
            setEngineNativeRegionEnd(heapBase, state, 0);
            setEngineNativeFreeRegion(heapBase, state, 0);
            setEngineNativeRegionActive(heapBase, state, 0);
            setEngineNativeRetiredRegion(heapBase, state, 0);
            var releasedCachedFrames = releaseNativeCachedFramesKernel(
                heapBase, state);
            var clearedPropertyCache = clearNativePropertyCacheKernel(
                heapBase, state);
            var collectionGeneration =
                engineGCGeneration(heapBase, state) + 1;
            if (collectionGeneration === 0) collectionGeneration = 1;
            setEngineGCGeneration(
                heapBase, state, collectionGeneration);
            setRecordMark(heapBase, frame, collectionGeneration);
            setRecordMark(
                heapBase, platformServices, collectionGeneration);
            setRecordMark(heapBase, arrayLengthKey, collectionGeneration);
            setRecordMark(heapBase, arrayPrototype, collectionGeneration);
            setRecordMark(heapBase, stringSupport, collectionGeneration);
            var collectionGlobalRoot = engineGCRoot(heapBase, state);
            if (collectionGlobalRoot !== 0) {
                setRecordMark(
                    heapBase, collectionGlobalRoot, collectionGeneration);
            }
            var collectionPersistentRoot = engineGCRootSlotHead(
                heapBase, state);
            if (collectionPersistentRoot !== 0) {
                setRecordMark(
                    heapBase, collectionPersistentRoot,
                    collectionGeneration);
            }
            var markResult = heapMarkKernel(
                heapBase, collectionBump,
                engineGCStackBase(heapBase, state),
                engineGCStackLimit(heapBase, state),
                collectionGeneration, frame, platformServices,
                arrayLengthKey, arrayPrototype, stringSupport,
                engineGCRoot(heapBase, state),
                engineGCContextHead(heapBase, state),
                engineGCNativeFunctionHead(heapBase, state),
                state - RecordLayout.HEAP_HEADER_BYTES,
                collectionPersistentRoot, 0);
            var markingFinished = nativeCollectorClockKernel(
                heapBase, state, platformServices);
            if (markResult !== 0) {
                collectionFailed = 1;
                var invalidParent = load32(
                    heapBase + engineGCStackBase(heapBase, state));
                var invalidParentType = load32(
                    heapBase + engineGCStackBase(heapBase, state) + 4);
                var invalidReferenceIndex = load32(
                    heapBase + engineGCStackBase(heapBase, state) + 8);
                var invalidTarget = load32(
                    heapBase + engineGCStackBase(heapBase, state) + 12);
                setEnginePC(heapBase, state, invalidParent);
                setEngineResult(heapBase, state, invalidTarget);
                setEngineCallRejectReason(heapBase, state,
                    CALL_DIAGNOSTIC_GC_INVALID_REFERENCE_BASE +
                    invalidParentType * CALL_DIAGNOSTIC_GC_TYPE_RADIX +
                    invalidReferenceIndex);
                /* An invalid reference is not safe to dereference, even for
                 * diagnostics. For malformed layouts the final diagnostic
                 * word is a size rather than an address. Keep the marker's
                 * reported value above and do not turn this controlled exit
                 * into a second invalid read or an allocation retry. */
                setEngineAllocationFailed(heapBase, state, 0);
                collectionCanResume = 0;
            } else {
                heapSweepKernel(
                    heapBase, collectionBump, collectionGeneration,
                    platformFreePointer(heapBase, platformServices));
                var sweepingFinished = nativeCollectorClockKernel(
                    heapBase, state, platformServices);
                var collectionLiveBytes = rebuildNativeAllocatorKernel(
                    heapBase, state, collectionBump);
                var indexingFinished = nativeCollectorClockKernel(
                    heapBase, state, platformServices);
                var markMicroseconds =
                    (markingFinished - collectionStarted) | 0;
                var sweepMicroseconds =
                    (sweepingFinished - markingFinished) | 0;
                var indexMicroseconds =
                    (indexingFinished - sweepingFinished) | 0;
                /* Wall-clock adjustments must not produce huge unsigned
                 * timings. Clamping affects diagnostics only, never policy. */
                if (markMicroseconds < 0) markMicroseconds = 0;
                if (sweepMicroseconds < 0) sweepMicroseconds = 0;
                if (indexMicroseconds < 0) indexMicroseconds = 0;
                var pauseMicroseconds = markMicroseconds +
                    sweepMicroseconds + indexMicroseconds;
                setEngineGCMarkMicroseconds(heapBase, state, markMicroseconds);
                setEngineGCSweepMicroseconds(heapBase, state, sweepMicroseconds);
                setEngineGCIndexMicroseconds(heapBase, state, indexMicroseconds);
                setEngineGCLiveBytes(heapBase, state, collectionLiveBytes);
                setEngineGCTotalMicroseconds(heapBase, state,
                    engineGCTotalMicroseconds(heapBase, state) +
                    pauseMicroseconds);
                if (pauseMicroseconds >
                        engineGCMaximumPauseMicroseconds(heapBase, state)) {
                    setEngineGCMaximumPauseMicroseconds(
                        heapBase, state, pauseMicroseconds);
                }
                /* Budget headroom against the live graph, counting interior
                 * free records once. Apply decreases too: retaining an old
                 * higher limit defeats this budget after the live set falls.
                 * The existing allocation retry still grows for a request
                 * that cannot fit contiguously immediately after collection. */
                var postCollectionLimit = postCollectionHeapLimitKernel(
                    engineNativeTailBump(heapBase, state), collectionLiveBytes,
                    engineNativeMaximumLimit(heapBase, state));
                setEngineNativeTailLimit(heapBase, state, postCollectionLimit);
                setEngineHeapLimit(heapBase, state, postCollectionLimit);
                setEngineGCCollections(heapBase, state,
                    engineGCCollections(heapBase, state) + 1);
                setEngineGCStressRemaining(heapBase, state,
                    engineGCStressInterval(heapBase, state));
                setEngineAllocationFailed(heapBase, state, 0);
                collectionJustRan = 1;
                frame = engineCurrentFrame(heapBase, state);
                reason = executeInterpreterTransitionsKernel(
                    heapBase, frame, platformServices, arrayLengthKey,
                    arrayPrototype, stringSupport, budget, state);
                instructionsCompleted = instructionsCompleted +
                    engineInstructions(heapBase, state);
                budget = budget - engineInstructions(heapBase, state);
            }
            }
            }
        }
        setEngineInstructions(heapBase, state, instructionsCompleted);
        if (engineNativeRegionActive(heapBase, state) === 0) {
        if (collectionFailed === 0) {
            /* A failed mark leaves ENGINE_HEAP_BUMP at the cursor of the
             * interior arena which was materialized before collection.  It
             * is not the high-water tail.  Preserve the separately tracked
             * tail on the diagnostic exit; replacing it here makes a caller
             * that inspects or resumes the failure overwrite live records. */
            setEngineNativeTailBump(
                heapBase, state, engineHeapBump(heapBase, state));
        }
        } else {
            var remainingRegion = engineHeapBump(heapBase, state);
            var remainingRegionSize =
                engineNativeRegionEnd(heapBase, state) - remainingRegion;
            if (remainingRegionSize >= FREE_RECORD_HEADER_BYTES) {
                setRecordType(heapBase, remainingRegion, RecordLayout.HEAP_TYPE_FREE);
                setRecordSize(heapBase, remainingRegion,
                              remainingRegionSize);
                setRecordMark(heapBase, remainingRegion, 0);
                setRecordFlags(heapBase, remainingRegion, NATIVE_ALLOCATION_REGION_FLAG);
            }
        }
        return reason;
    }

    function reservePortableRecordKernel(heapBase, state, bytes) {
        var previousFailure = engineAllocationFailed(heapBase, state);
        var reserved = reserveNativeAllocationKernel(heapBase, state, bytes);
        setEngineAllocationFailed(heapBase, state, previousFailure);
        if (reserved === 0) return 0;
        var address = engineHeapBump(heapBase, state);
        var next = address + bytes;
        setEngineHeapBump(heapBase, state, next);
        setRecordType(heapBase, address, RecordLayout.HEAP_TYPE_FREE);
        setRecordSize(heapBase, address, bytes);
        setRecordMark(heapBase, address, 0);
        setRecordFlags(heapBase, address, NATIVE_ALLOCATION_REGION_FLAG);
        if (engineNativeRegionActive(heapBase, state) === 0) {
            setEngineNativeTailBump(heapBase, state, next);
        } else {
            var remaining = engineNativeRegionEnd(heapBase, state) - next;
            if (remaining >= FREE_RECORD_HEADER_BYTES) {
                setRecordType(heapBase, next, RecordLayout.HEAP_TYPE_FREE);
                setRecordSize(heapBase, next, remaining);
                setRecordMark(heapBase, next, 0);
                setRecordFlags(heapBase, next, NATIVE_ALLOCATION_REGION_FLAG);
            }
        }
        return address;
    }

    function initializePortableRecordKernel(heapBase, state, type, bytes,
                                           word0, word1, word2, word3) {
        var address = reservePortableRecordKernel(heapBase, state, bytes);
        if (address === 0) return 0;
        setRecordType(heapBase, address, type);
        setRecordMark(heapBase, address, 0);
        setRecordFlags(heapBase, address, 0);
        var end = address + bytes;
        var cursor = address + RecordLayout.HEAP_HEADER_BYTES;
        var services = enginePlatformServices(heapBase, state);
        var memsetPointer = platformMemsetPointer(heapBase, services);
        if (memsetPointer !== 0) {
            var cleared = callNativeI32(memsetPointer, heapBase + cursor,
                0, end - cursor);
        } else {
            while (cursor < end) {
                store32(heapBase + cursor, 0);
                cursor = cursor + RecordLayout.HEAP_WORD_BYTES;
            }
        }
        if (bytes >= RecordLayout.HEAP_HEADER_BYTES + 4 * RecordLayout.HEAP_WORD_BYTES) {
            var payload = heapBase + address + RecordLayout.HEAP_HEADER_BYTES;
            store32(payload, word0);
            store32(payload + RecordLayout.HEAP_WORD_BYTES, word1);
            store32(payload + 2 * RecordLayout.HEAP_WORD_BYTES, word2);
            store32(payload + 3 * RecordLayout.HEAP_WORD_BYTES, word3);
        }
        return address;
    }

    /* Prefer keeping the final eighth available for larger records. A miss
     * on this placement policy is not OOM: reserveNativeAllocationKernel
     * tries one unrestricted fit before asking the dispatcher to collect. */
    function nativeTailAllocationLimitKernel(heapBase, state, bytes, limit) {
        return nativeAllocationRegionLimitKernel(heapBase, state, bytes, limit, 0);
    }

    function reserveNativeAllocationKernel(heapBase, state, bytes) {
        var current = engineHeapBump(heapBase, state);
        var currentLimit = engineHeapLimit(heapBase, state);
        if (engineNativeRegionActive(heapBase, state) === 0) {
            currentLimit = nativeTailAllocationLimitKernel(
                heapBase, state, bytes, currentLimit);
        }

        /* Validate the allocation before doing address arithmetic.  The old
         * `current + bytes <= limit` test could itself overflow and accept a
         * wrapped heap bump.  All heap records are aligned and include the
         * common header, so rejecting any other request makes this function
         * the single authoritative boundary for native heap allocation. */
        if (bytes < MINIMUM_RECORD_BYTES) {
            setEngineAllocationRequestBytes(heapBase, state, bytes);
            setEngineAllocationFailed(heapBase, state, 1);
            return 0;
        }
        if ((bytes & RecordLayout.RECORD_ALIGNMENT_MASK) !== 0) {
            setEngineAllocationRequestBytes(heapBase, state, bytes);
            setEngineAllocationFailed(heapBase, state, 1);
            return 0;
        }
        if (current >= RecordLayout.HEAP_FIRST_RECORD) {
            if (current <= currentLimit) {
                if (bytes <= currentLimit - current) {
                    return 1;
                }
            }
        }
        if (engineNativeRegionActive(heapBase, state) !== 0) {
            var remaining = current;
            var activeRegionEnd = engineNativeRegionEnd(heapBase, state);
            var remainingSize = 0;
            if (remaining >= RecordLayout.HEAP_FIRST_RECORD) {
                if (remaining <= activeRegionEnd) {
                    remainingSize = activeRegionEnd - remaining;
                }
            }
            if (remainingSize >= FREE_RECORD_HEADER_BYTES) {
                setRecordType(heapBase, remaining, RecordLayout.HEAP_TYPE_FREE);
                setRecordSize(heapBase, remaining, remainingSize);
                setRecordMark(heapBase, remaining, 0);
                setRecordFlags(heapBase, remaining, 0);
            }
            if (remainingSize >= RecordLayout.MIN_NATIVE_REGION_BYTES) {
                /* A larger request can leave a useful remainder in this
                 * arena. Publish it back to the allocator immediately: it
                 * may not fit this request, but subsequent smaller records
                 * must not consume the tail while reusable storage waits
                 * for another full collection. The active arena has already
                 * been detached and its suffix is a complete free record. */
                var insertedRemaining = insertNativeFreeRegionKernel(
                    heapBase, state, remaining);
            } else if (remainingSize >= FREE_RECORD_HEADER_BYTES) {
                setRecordMark(heapBase, remaining,
                    engineNativeRetiredRegion(heapBase, state));
                setEngineNativeRetiredRegion(heapBase, state, remaining);
            }
            setEngineNativeRegionActive(heapBase, state, 0);
        } else {
            setEngineNativeTailBump(heapBase, state, current);
        }
        if (activateNativeFreeRegionKernel(heapBase, state, bytes, 0) === 1) {
            return 1;
        }
        var tailBump = engineNativeTailBump(heapBase, state);
        var tailLimit = engineNativeTailLimit(heapBase, state);
        setEngineHeapBump(heapBase, state, tailBump);
        setEngineHeapLimit(heapBase, state, tailLimit);
        tailLimit = nativeTailAllocationLimitKernel(
            heapBase, state, bytes, tailLimit);
        if (tailBump >= RecordLayout.HEAP_FIRST_RECORD) {
            if (tailBump <= tailLimit) {
                if (bytes <= tailLimit - tailBump) {
                    return 1;
                }
            }
        }
        /* Placement is a preference, not exhaustion. Try one unrestricted
         * reservation before requesting GC. No sticky mode or instruction
         * retry is needed when usable storage already exists. */
        if (activateNativeFreeRegionKernel(heapBase, state, bytes, 1) === 1) return 1;
        tailLimit = engineNativeTailLimit(heapBase, state);
        setEngineHeapBump(heapBase, state, tailBump);
        setEngineHeapLimit(heapBase, state, tailLimit);
        if (tailBump >= RecordLayout.HEAP_FIRST_RECORD && tailBump <= tailLimit &&
                bytes <= tailLimit - tailBump) return 1;
        setEngineAllocationRequestBytes(heapBase, state, bytes);
        setEngineAllocationFailed(heapBase, state, 1);
        return 0;
    }

    function typeofValueKernel(heapBase, targetCell, sourceCell,
                               stringSupport) {
        var tag = VALUE_TAG_UNDEFINED;
        if (sourceCell !== 0) tag = valueCellTag(0, sourceCell);
        var supportIndex = RuntimeSupportLayout.TYPE_UNDEFINED;
        if (tag === VALUE_TAG_NULL) {
            supportIndex = RuntimeSupportLayout.TYPE_OBJECT;
        } else if (tag === VALUE_TAG_FALSE) {
            supportIndex = RuntimeSupportLayout.TYPE_BOOLEAN;
        } else if (tag === VALUE_TAG_TRUE) {
            supportIndex = RuntimeSupportLayout.TYPE_BOOLEAN;
        } else if (tag === VALUE_TAG_INT32) {
            supportIndex = RuntimeSupportLayout.TYPE_NUMBER;
        } else if (tag === VALUE_TAG_DOUBLE) {
            supportIndex = RuntimeSupportLayout.TYPE_NUMBER;
        } else if (tag === RecordLayout.VALUE_TAG_REFERENCE) {
            var reference = valueCellReference(0, sourceCell);
            var type = recordType(heapBase, reference);
            if (type === RecordLayout.HEAP_TYPE_STRING) {
                supportIndex = RuntimeSupportLayout.TYPE_STRING;
            } else if (type === RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
                supportIndex = RuntimeSupportLayout.TYPE_FUNCTION;
            } else if (type === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                supportIndex = RuntimeSupportLayout.TYPE_FUNCTION;
            } else supportIndex = RuntimeSupportLayout.TYPE_OBJECT;
        }
        var supportCell = vectorCellAddress(
            heapBase, stringSupport, supportIndex);
        setValueCellReference(targetCell,
                              valueCellReference(0, supportCell));
        return 1;
    }

    function deletePropertyInstructionKernel(heapBase, state, frame, pc, opcode,
            instructions, stringSupport, target, receiver, key, strictMode, lengthKey, arrayPrototype) {
        if (propertyKeyNeedsConversionKernel(heapBase, key) !== 0) {
            var operation = PropertyOperation.DELETE;
            if (strictMode !== 0) operation = PropertyOperation.DELETE_STRICT;
            if (enterPropertyOperationKernel(heapBase, state, frame, pc, operation,
                    target, receiver, key, 0, stringSupport, arrayPrototype) === 0) {
                return unsupportedExitKernel(heapBase, state, frame, pc, opcode, instructions);
            }
            return resumeEnteredPropertyFrameKernel(heapBase, state, instructions);
        }
        var result = deletePropertyKernel(heapBase, state, target, receiver,
            key, strictMode, lengthKey, stringSupport);
        if (result === PropertyDeleteResult.REJECTED) return typeErrorAtInstructionKernel(
            heapBase, state, frame, pc, opcode, instructions, stringSupport,
            RuntimeSupportLayout.DELETE_NON_CONFIGURABLE_MESSAGE);
        if (result === PropertyDeleteResult.UNSUPPORTED) return unsupportedExitKernel(
            heapBase, state, frame, pc, opcode, instructions);
        return PropertyDeleteResult.HANDLED;
    }

    function deletePropertyKernel(heapBase, state, targetCell, objectCell,
                                  keyCell, strictMode, arrayLengthKey, stringSupport) {
        if (valueCellTag(0, objectCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var object = valueCellReference(0, objectCell);
        var objectType = recordType(heapBase, object);
        var keyTag = valueCellTag(0, keyCell);
        if (objectType === RecordLayout.HEAP_TYPE_OBJECT &&
                (recordFlags(heapBase, object) & ObjectClassFlags.PRIMITIVE_WRAPPER) !== 0) {
            var wrapped = primitiveWrapperValueCellKernel(heapBase, object, stringSupport);
            if (wrapped !== 0 && valueCellTag(0, wrapped) === VALUE_TAG_REFERENCE) {
                var wrappedValue = valueCellReference(0, wrapped);
                if (recordType(heapBase, wrappedValue) === RecordLayout.HEAP_TYPE_STRING &&
                        stringOwnPropertyKeyKernel(heapBase, wrappedValue, keyCell, arrayLengthKey) === 1) {
                    if (strictMode !== 0) return PropertyDeleteResult.REJECTED;
                    setValueCellFalse(targetCell);
                    return PropertyDeleteResult.HANDLED;
                }
            }
        }
        if (objectType === RecordLayout.HEAP_TYPE_STRING) {
            var stringOwn = stringOwnPropertyKeyKernel(heapBase, object, keyCell, arrayLengthKey);
            if (stringOwn === STRING_PROPERTY_KEY_UNSUPPORTED) return 0;
            if (stringOwn !== 0) {
                if (strictMode !== 0) return PropertyDeleteResult.REJECTED;
                setValueCellFalse(targetCell);
            } else setValueCellTrue(targetCell);
            return 1;
        }
        if (objectType === RecordLayout.HEAP_TYPE_ARRAY) {
            if (arrayReserved(heapBase, object) === 0 && keyTag === RecordLayout.VALUE_TAG_REFERENCE) {
                var deleteArrayKey = valueCellReference(0, keyCell);
                if (recordType(heapBase, deleteArrayKey) === RecordLayout.HEAP_TYPE_STRING) {
                    if (stringKeysEqualKernel(heapBase, deleteArrayKey, arrayLengthKey) === 1) {
                        if (strictMode !== 0) return PropertyDeleteResult.REJECTED;
                        setValueCellFalse(targetCell);
                        return 1;
                    }
                }
            }
            var elementIndex = -1;
            if (keyTag === VALUE_TAG_INT32) {
                elementIndex = valueCellInt32(0, keyCell);
            } else if (keyTag === RecordLayout.VALUE_TAG_REFERENCE) {
                var indexedDeleteKey = valueCellReference(0, keyCell);
                if (recordType(heapBase, indexedDeleteKey) === RecordLayout.HEAP_TYPE_STRING) {
                    elementIndex = propertyKeyIndexKernel(heapBase, indexedDeleteKey);
                }
            }
            if (elementIndex >= 0 && (arrayPropertyHead(heapBase, object) === 0 ||
                indexedOwnPropertyDescriptorKernel(heapBase, state, object, elementIndex) === 0)) {
                var elements = arrayElements(heapBase, object);
                if (elementIndex < vectorLength(heapBase, elements)) {
                    if (detachArgumentMappingKernel(heapBase, state, object, elementIndex) === 0) return 0;
                    setValueCellTag(0, vectorCellAddress(heapBase, elements, elementIndex), 0);
                }
                setValueCellTrue(targetCell);
                return 1;
            }
        }
        var numericKey = 0;
        var keyIndex = 0;
        var key = 0;
        if (keyTag === VALUE_TAG_INT32) {
            keyIndex = valueCellInt32(0, keyCell);
            if (keyIndex < 0) return 0;
            numericKey = 1;
        } else if (keyTag === RecordLayout.VALUE_TAG_REFERENCE) {
            key = valueCellReference(0, keyCell);
            var keyType = recordType(heapBase, key);
            if (keyType !== RecordLayout.HEAP_TYPE_STRING) return 0;
        } else return 0;
        var property = 0;
        if (objectType === RecordLayout.HEAP_TYPE_ARRAY) {
            property = lastOwnPropertyEntryKernel(heapBase, object);
        } else if (objectType >= RecordLayout.HEAP_TYPE_OBJECT) {
            if (objectType <= RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                property = lastOwnPropertyEntryKernel(heapBase, object);
            }
        }
        if (objectType === RecordLayout.HEAP_TYPE_REGEXP) {
            property = lastOwnPropertyEntryKernel(heapBase, object);
        } else if (objectType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
            property = lastOwnPropertyEntryKernel(heapBase, object);
        }
        if (property === 0) {
            setValueCellTrue(targetCell);
            return 1;
        }
        var previous = 0;
        var found = 0;
        /* Packed objects already have an optional hash index. In particular,
         * deleting an absent named key must not scan an ever-growing map:
         * atom/metadata tables routinely perform that operation while loading
         * new source. Legacy linked records still need their predecessor. */
        if (objectType === RecordLayout.HEAP_TYPE_OBJECT && numericKey === 0) {
            found = findCachedOwnObjectPropertyKernel(heapBase, state, object, key,
                RecordLayout.PROPERTY_INDEX_MINIMUM_PROPERTIES);
            property = 0;
        }
        while (property !== 0) {
            var deleteKeyMatches = 0;
            if (numericKey === 1) {
                deleteKeyMatches = propertyKeyMatchesIndexKernel(
                    heapBase, ownPropertyEntryKeyKernel(heapBase, object, property), keyIndex);
            } else {
                deleteKeyMatches = stringKeysEqualKernel(
                    heapBase, ownPropertyEntryKeyKernel(heapBase, object, property), key);
            }
            if (deleteKeyMatches === 1) {
                found = property;
                property = 0;
            } else {
                previous = property;
                property = previousOwnPropertyEntryKernel(heapBase, object, property);
            }
        }
        if (found === 0) {
            setValueCellTrue(targetCell);
            return 1;
        }
        if ((ownPropertyEntryAttributesKernel(heapBase, object, found) &
             PROPERTY_ATTRIBUTE_CONFIGURABLE) === 0) {
            if (strictMode !== 0) return PropertyDeleteResult.REJECTED;
            setValueCellFalse(targetCell);
            return 1;
        }
        var removedEntry = removeOwnPropertyEntryKernel(
            heapBase, state, object, found, previous);
        if (objectType === RecordLayout.HEAP_TYPE_ARRAY && elementIndex >= 0) {
            if (detachArgumentMappingKernel(heapBase, state, object, elementIndex) === 0) return 0;
            var deletedElements = arrayElements(heapBase, object);
            if (elementIndex < vectorLength(heapBase, deletedElements)) {
                setValueCellTag(0, vectorCellAddress(heapBase, deletedElements, elementIndex), 0);
            }
        }
        setValueCellTrue(targetCell);
        return 1;
    }

    /* Resolve present own storage only. The caller handles explicit property
     * descriptors and prototype traversal; zero means there is no dense cell.
     * Keep decimal parsing out of the dispatch entry's local working set. */
    function namedArrayIndexCellKernel(heapBase, array, key) {
        var index = propertyKeyIndexKernel(heapBase, key);
        if (index < 0) return 0;
        var elements = arrayElements(heapBase, array);
        if (index >= vectorLength(heapBase, elements)) return 0;
        var cell = vectorCellAddress(heapBase, elements, index);
        if (valueCellTag(0, cell) === 0) return 0;
        var mapped = argumentsMappedCellKernel(heapBase, array, index);
        if (mapped !== 0) return mapped;
        return cell;
    }

    function instanceofKernel(heapBase, targetCell, valueCell,
                              constructorCell, stringSupport) {
        if (valueCellTag(0, constructorCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var constructor = valueCellReference(0, constructorCell);
        var constructorType = recordType(heapBase, constructor);
        while (constructorType === RecordLayout.HEAP_TYPE_NATIVE_FUNCTION &&
                nativeFunctionMetadata(heapBase, constructor) === NativeIntrinsics.BOUND_FUNCTION) {
            var boundData = functionClosure(heapBase, constructor);
            if (boundData === 0) return 0;
            constructor = valueCellReference(0, vectorCellAddress(
                heapBase, boundData, BOUND_FUNCTION_TARGET));
            constructorType = recordType(heapBase, constructor);
        }
        if (constructorType !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) {
            if (constructorType !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
        }
        var prototypeKeyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.PROTOTYPE_KEY);
        var prototypeKey = valueCellReference(0, prototypeKeyCell);
        var property = lastOwnPropertyEntryKernel(heapBase, constructor);
        var expectedPrototype = 0;
        while (property !== 0) {
            if (ownPropertyEntryKeyKernel(heapBase, constructor, property) === prototypeKey) {
                if (propertyValueTag(heapBase, property) !==
                    RecordLayout.VALUE_TAG_REFERENCE) return 0;
                expectedPrototype = propertyValueReference(heapBase, property);
                property = 0;
            } else property = previousOwnPropertyEntryKernel(heapBase, constructor, property);
        }
        if (expectedPrototype === 0) return 0;
        var expectedType = recordType(heapBase, expectedPrototype);
        if (expectedType < RecordLayout.HEAP_TYPE_OBJECT) return 0;
        if (expectedType > RecordLayout.HEAP_TYPE_BUFFER_VIEW) return 0;
        var current = 0;
        if (valueCellTag(0, valueCell) === RecordLayout.VALUE_TAG_REFERENCE) {
            var value = valueCellReference(0, valueCell);
            var valueType = recordType(heapBase, value);
            /* Typed-array constructor identity remains in runtime metadata.
             * Defer it until constructor metadata is heap-owned as well. */
            if (valueType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) return 0;
            if (valueType >= RecordLayout.HEAP_TYPE_OBJECT) {
                if (valueType <= RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                    current = objectPrototype(heapBase, value);
                } else if (valueType === RecordLayout.HEAP_TYPE_REGEXP) {
                    current = regexpPrototype(heapBase, value);
                }
            }
        }
        var matches = 0;
        while (current !== 0) {
            if (current === expectedPrototype) {
                matches = 1;
                current = 0;
            } else {
                var currentType = recordType(heapBase, current);
                if (currentType >= RecordLayout.HEAP_TYPE_OBJECT) {
                    if (currentType <= RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                        current = objectPrototype(heapBase, current);
                    } else if (currentType === RecordLayout.HEAP_TYPE_REGEXP) {
                        current = regexpPrototype(heapBase, current);
                    } else if (currentType === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        current = bufferViewPrototype(heapBase, current);
                    } else current = 0;
                } else current = 0;
            }
        }
        if (matches === 1) setValueCellTrue(targetCell);
        else setValueCellFalse(targetCell);
        return 1;
    }

    /* Typed-array lengths are in elements; byteLength and byteOffset are in
     * bytes. Keep both computed and constant property reads on this path. */
    function typedArrayMetadataGetKernel(heapBase, targetCell, view, key, stringSupport) {
        var kind = bufferViewKind(heapBase, view);
        if (kind === BUFFER_KIND_NATIVE) return 0;
        var lengthKey = valueCellReference(0, vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.BYTE_LENGTH_KEY));
        if (stringKeysEqualKernel(heapBase, key, lengthKey) === 1) {
            var bytes = 1;
            if (kind !== BUFFER_KIND_ARRAY_BUFFER) bytes = typedArrayElementBytesKernel(kind);
            if (bytes === 0) return 0;
            setValueCellInt32(targetCell, bufferViewLength(heapBase, view) * bytes);
            return 1;
        }
        if (kind === BUFFER_KIND_ARRAY_BUFFER) return 0;
        var offsetKey = valueCellReference(0, vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.BYTE_OFFSET_KEY));
        if (stringKeysEqualKernel(heapBase, key, offsetKey) === 1) {
            setValueCellInt32(targetCell, bufferViewOffset(heapBase, view));
            return 1;
        }
        return 0;
    }

    function bufferIsBufferKernel(heapBase, targetCell, registerAddress,
                                  argumentsVector, argumentCount) {
        var matches = 0;
        if (argumentCount > 0) {
            var cell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 0);
            if (cell !== 0) {
                if (valueCellTag(0, cell) === RecordLayout.VALUE_TAG_REFERENCE) {
                    var object = valueCellReference(0, cell);
                    if (recordType(heapBase, object) === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                        if (bufferViewKind(heapBase, object) ===
                                BUFFER_KIND_NATIVE) {
                            matches = 1;
                        }
                    }
                }
            }
        }
        if (matches === 1) setValueCellTrue(targetCell);
        else setValueCellFalse(targetCell);
        return 1;
    }

    function programArgumentCellKernel(heapBase, argumentsVector,
                                       registerAddress, argumentIndex) {
        var registerIndex = integerVectorValue(
            heapBase, argumentsVector, argumentIndex);
        if (registerIndex < 0) return 0;
        return valueCellAddress(0, registerAddress, registerIndex);
    }

    function programIntArgumentKernel(heapBase, state, argumentsVector,
                                      registerAddress, argumentIndex) {
        var cell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, argumentIndex);
        if (cell === 0) return INVALID_PROGRAM_INTEGER;
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_INT32) return valueCellInt32(0, cell);
        /* Guest arithmetic may keep exact integers in double cells. Program
         * adoption validates the number, not the VM's choice of representation.
         * In particular, negative top-level catch descriptors use this path. */
        if (tag === VALUE_TAG_DOUBLE) {
            var integer = toInt32F64(loadNumberF64(
                cell + RecordLayout.VALUE_CELL_LOW, tag));
            setEngineScratchLeft(heapBase, state, integer);
            if (equalF64(loadNumberF64(cell + RecordLayout.VALUE_CELL_LOW, tag),
                    loadI32F64(engineScratchLeftAddress(heapBase, state))) === 1) {
                return integer;
            }
        }
        return INVALID_PROGRAM_INTEGER;
    }

    function programBooleanArgumentKernel(heapBase, argumentsVector,
                                          registerAddress, argumentIndex) {
        var cell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, argumentIndex);
        if (cell === 0) return INVALID_PROGRAM_BOOLEAN;
        var tag = valueCellTag(0, cell);
        if (tag === VALUE_TAG_FALSE) return 0;
        if (tag === VALUE_TAG_TRUE) return 1;
        return INVALID_PROGRAM_BOOLEAN;
    }

    function initializeProgramVectorKernel(heapBase, vector, length,
                                           initialInteger) {
        var bytes = VECTOR_FIXED_BYTES + length * RecordLayout.VALUE_CELL_BYTES;
        setRecordType(heapBase, vector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, vector, bytes);
        setRecordMark(heapBase, vector, 0);
        setRecordFlags(heapBase, vector, 0);
        setVectorLength(heapBase, vector, length);
        setVectorCapacity(heapBase, vector, length);
        var index = 0;
        while (index < length) {
            var cell = vectorCellAddress(heapBase, vector, index);
            if (initialInteger === INVALID_PROGRAM_INTEGER) {
                setValueCellUndefined(cell);
            } else setValueCellInt32(cell, initialInteger);
            index = index + 1;
        }
        return bytes;
    }

    function integerVectorRecordBytesKernel(length) {
        return (RecordLayout.INTEGER_VECTOR_FIXED_BYTES + length * RecordLayout.HEAP_WORD_BYTES +
            RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
    }

    function initializeIntegerVectorKernel(heapBase, vector, length, initial) {
        var bytes = integerVectorRecordBytesKernel(length);
        setRecordType(heapBase, vector, RecordLayout.HEAP_TYPE_INTEGER_VECTOR);
        setRecordSize(heapBase, vector, bytes);
        setRecordMark(heapBase, vector, 0);
        setRecordFlags(heapBase, vector, 0);
        setVectorLength(heapBase, vector, length);
        setVectorCapacity(heapBase, vector, length);
        setIntegerVectorExecutionCache(heapBase, vector, 0);
        setIntegerVectorReserved(heapBase, vector, 0);
        var index = 0;
        while (index < length) {
            setIntegerVectorValue(heapBase, vector, index, initial);
            index = index + 1;
        }
        return bytes;
    }

    /* One format after the call boundary. Compiler lists are already packed;
     * mutable embedding lists are validated and copied for this invocation.
     * Readers need only the existing integer-vector accessor. No expanded
     * tagged cache is attached to immutable program metadata. */
    function argumentRegisterVectorKernel(heapBase, state, descriptor) {
        var kind = recordType(heapBase, descriptor);
        if (kind === RecordLayout.HEAP_TYPE_INTEGER_VECTOR) {
            return descriptor;
        }
        var vector = 0;
        if (kind === RecordLayout.HEAP_TYPE_ARRAY) vector = arrayElements(heapBase, descriptor);
        else if (kind === RecordLayout.HEAP_TYPE_VALUE_VECTOR) vector = descriptor;
        else return 0;
        var count = vectorLength(heapBase, vector), index = 0;
        while (index < count) {
            var sourceCell = vectorCellAddress(heapBase, vector, index);
            if (valueCellTag(0, sourceCell) !== VALUE_TAG_INT32 ||
                    valueCellInt32(0, sourceCell) < 0) {
                setEngineCallRejectReason(heapBase, state, CALL_REJECT_ARGUMENT_REGISTER);
                return 0;
            }
            index++;
        }
        var bytes = integerVectorRecordBytesKernel(count);
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var packed = engineHeapBump(heapBase, state);
        initializeIntegerVectorKernel(heapBase, packed, count, 0);
        index = 0;
        while (index < count) {
            setIntegerVectorValue(heapBase, packed, index,
                valueCellInt32(0, vectorCellAddress(heapBase, vector, index)));
            index++;
        }
        setEngineHeapBump(heapBase, state, packed + bytes);
        return packed;
    }

    function programCallableRecordBytesKernel(strict, selfBindingName) {
        var bytes = RecordLayout.PROGRAM_CALLABLE_RECORD_BYTES;
        if (strict !== 0) bytes = bytes + RecordLayout.RESTRICTED_FUNCTION_PROPERTY_BYTES;
        if (selfBindingName !== 0) bytes = bytes + ENVIRONMENT_FIXED_BYTES + RecordLayout.VALUE_CELL_BYTES;
        return bytes;
    }

    function initializeRestrictedPropertyKernel(
            heapBase, property, nextProperty, keyCell, thrower) {
        var initialized = initializeDataPropertyKernel(
            heapBase, property, nextProperty, keyCell,
            RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR, RecordLayout.VALUE_TAG_REFERENCE, thrower);
        setPropertySetter(heapBase, property, thrower);
        return initialized;
    }

    function initializeProgramCallableKernel(heapBase, callable, program,
                                             context, stringSupport) {
        /* Firefox 1's Function#toString decompiler rewrites a local named
         * exactly `prototype` when another identifier begins with that word.
         * Kernel source is obtained through Function#toString, so keep this
         * unambiguous name in the portable dialect. */
        var callablePrototype = callable + FUNCTION_RECORD_BYTES;
        /* Functions retain the function-record named-property layout. Only
         * ordinary OBJECT records use owner-relative packed entry numbers. */
        var lengthProperty = callablePrototype + OBJECT_RECORD_BYTES;
        var prototypeProperty = lengthProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var constructorStorage = prototypeProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        var functionPrototypeCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.FUNCTION_PROTOTYPE);
        var objectPrototypeCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.OBJECT_PROTOTYPE);
        var prototypeKeyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.PROTOTYPE_KEY);
        var constructorKeyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.CONSTRUCTOR_KEY);
        setRecordType(heapBase, callable, RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION);
        setRecordSize(heapBase, callable, FUNCTION_RECORD_BYTES);
        setRecordMark(heapBase, callable, 0);
        setRecordFlags(heapBase, callable, 0);
        setObjectPrototype(heapBase, callable,
                           valueCellReference(0, functionPrototypeCell));
        setObjectPropertyHead(heapBase, callable, prototypeProperty);
        setFunctionClosure(heapBase, callable, 0);
        setFunctionMetadata(heapBase, callable, program);
        setFunctionHomeContext(heapBase, callable, context);
        setRecordType(heapBase, callablePrototype, RecordLayout.HEAP_TYPE_OBJECT);
        setRecordSize(heapBase, callablePrototype, OBJECT_RECORD_BYTES);
        setRecordMark(heapBase, callablePrototype, 0);
        setRecordFlags(heapBase, callablePrototype, 0);
        setObjectPrototype(heapBase, callablePrototype,
                           valueCellReference(0, objectPrototypeCell));
        initializeOwnPropertyStorageKernel(heapBase, callablePrototype, constructorStorage, 1);
        setObjectExtensible(heapBase, callablePrototype, 1);
        setObjectReserved(heapBase, callablePrototype, 0);
        var sharedArgumentsTail = 0;
        if ((programFlags(heapBase, program) & PROGRAM_FLAG_STRICT) === 0) {
            sharedArgumentsTail = valueCellReference(0, vectorCellAddress(heapBase,
                stringSupport, RuntimeSupportLayout.LEGACY_ARGUMENTS_PROPERTY));
        }
        var initializedProperty = initializeDataPropertyKernel(
            heapBase, lengthProperty, sharedArgumentsTail,
            vectorCellAddress(heapBase, stringSupport,
                RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY), 0, VALUE_TAG_INT32,
            integerVectorLength(heapBase, programParameterSlots(heapBase, program)));
        initializedProperty = initializeDataPropertyKernel(
            heapBase, prototypeProperty, lengthProperty, prototypeKeyCell,
            PROPERTY_ATTRIBUTE_WRITABLE, RecordLayout.VALUE_TAG_REFERENCE, callablePrototype);
        initializeOwnDataEntryKernel(heapBase, callablePrototype, 1,
            constructorKeyCell,
            PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_CONFIGURABLE, callable);
        var end = constructorStorage + RecordLayout.PROPERTY_STORAGE_SINGLE_BYTES;
        if ((programFlags(heapBase, program) & PROGRAM_FLAG_STRICT) !== 0) {
            var callerProperty = end;
            var argumentsProperty = callerProperty + RecordLayout.PROPERTY_RECORD_BYTES;
            var thrower = valueCellReference(0, vectorCellAddress(
                heapBase, stringSupport, RuntimeSupportLayout.STRICT_ARGUMENTS_THROWER));
            initializedProperty = initializeRestrictedPropertyKernel(
                heapBase, callerProperty, prototypeProperty,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.CALLER_KEY), thrower);
            initializedProperty = initializeRestrictedPropertyKernel(
                heapBase, argumentsProperty, callerProperty,
                vectorCellAddress(heapBase, stringSupport, RuntimeSupportLayout.ARGUMENTS_KEY), thrower);
            setObjectPropertyHead(heapBase, callable, argumentsProperty);
            end = argumentsProperty + RecordLayout.PROPERTY_RECORD_BYTES;
        }
        var selfName = programSelfBindingName(heapBase, program);
        if (selfName !== 0) {
            var selfEnvironment = end;
            var selfBytes = ENVIRONMENT_FIXED_BYTES + RecordLayout.VALUE_CELL_BYTES;
            setRecordType(heapBase, selfEnvironment, RecordLayout.HEAP_TYPE_ENVIRONMENT);
            setRecordSize(heapBase, selfEnvironment, selfBytes);
            setRecordMark(heapBase, selfEnvironment, 0);
            setRecordFlags(heapBase, selfEnvironment,
                RecordLayout.ENVIRONMENT_SINGLE_BINDING_FLAG | RecordLayout.ENVIRONMENT_IMMUTABLE_BINDING_FLAG);
            setEnvironmentParent(heapBase, selfEnvironment, 0);
            setEnvironmentProgram(heapBase, selfEnvironment, 0);
            setEnvironmentCount(heapBase, selfEnvironment, 1);
            setEnvironmentScopeData(heapBase, selfEnvironment, selfName);
            setEnvironmentArgumentMap(heapBase, selfEnvironment, 0);
            setEnvironmentPadding(heapBase, selfEnvironment, 0);
            setValueCellReference(environmentCellAddress(heapBase, selfEnvironment, 0), callable);
            setFunctionClosure(heapBase, callable, selfEnvironment);
            end = end + selfBytes;
        }
        return end;
    }

    /* A construction transaction may span separate free regions. Until all
     * pieces are reserved they are valid, unindexed FREE records, not a
     * partially rooted program. No collection/callback runs inside this
     * transaction. On failure the next sweep can reclaim/coalesce every
     * unpublished piece; on success their final types/edges are installed
     * before publishing the callable. */
    function reserveUnpublishedProgramRecordKernel(heapBase, state, bytes) {
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var address = engineHeapBump(heapBase, state);
        setRecordType(heapBase, address, RecordLayout.HEAP_TYPE_FREE);
        setRecordSize(heapBase, address, bytes);
        setRecordMark(heapBase, address, 0);
        setRecordFlags(heapBase, address, 0);
        setEngineHeapBump(heapBase, state, address + bytes);
        return address;
    }

    /* Large code/constant payloads use the same traced, budgeted byte backing
     * as typed arrays. Its prefix has the ordinary inline data layout, so
     * execution can cache a transient data address without changing dispatch.
     * The actual guest record contains only a heap-relative backing edge. */
    function reserveBackedProgramDataKernel(heapBase, state, type, bytes) {
        var backingBytes = bufferBackingRecordBytesKernel(heapBase, state, bytes);
        var record = reserveUnpublishedProgramRecordKernel(heapBase, state,
            RecordLayout.BACKED_PROGRAM_DATA_RECORD_BYTES);
        if (record === 0) return 0;
        var backing = reserveUnpublishedProgramRecordKernel(heapBase, state, backingBytes);
        if (backing === 0) return 0;
        /* Keep both records unpublished until the whole construction has
         * native storage. In particular, do not allocate external memory
         * before a subsequent integer-vector reservation can fail. */
        if (type === RecordLayout.HEAP_TYPE_BYTECODE) {
            setBytecodeBacking(heapBase, record, backing);
        } else setVectorBacking(heapBase, record, backing);
        return record;
    }

    function initializeBackedProgramDataKernel(
            heapBase, state, record, type, length, bytes) {
        var backingBytes = bufferBackingRecordBytesKernel(heapBase, state, bytes);
        var backing = 0;
        if (type === RecordLayout.HEAP_TYPE_BYTECODE) {
            backing = bytecodeBacking(heapBase, record);
        } else backing = vectorBacking(heapBase, record);
        if (initializeBufferBackingKernel(heapBase, state, backing, backingBytes, bytes) === 0) return 0;
        var data = bufferBackingDataOffsetKernel(heapBase, backing);
        setRecordType(heapBase, record, type);
        setRecordSize(heapBase, record, RecordLayout.BACKED_PROGRAM_DATA_RECORD_BYTES);
        setRecordMark(heapBase, record, 0);
        if (type === RecordLayout.HEAP_TYPE_BYTECODE) {
            setRecordFlags(heapBase, record, RecordLayout.BYTECODE_BACKED_FLAG);
            setBytecodeLength(heapBase, record, length);
            setBytecodeExecutionCache(heapBase, record, 0);
            setBytecodeBacking(heapBase, record, backing);
            setRecordType(heapBase, data, type);
            setRecordSize(heapBase, data, bytes);
            setRecordMark(heapBase, data, 0);
            setRecordFlags(heapBase, data, 0);
            setBytecodeLength(heapBase, data, length);
            setBytecodeExecutionCache(heapBase, data, 0);
        } else {
            setRecordFlags(heapBase, record, RecordLayout.VECTOR_BACKED_FLAG);
            setVectorLength(heapBase, record, length);
            setVectorCapacity(heapBase, record, length);
            setVectorBacking(heapBase, record, backing);
            var initialized = initializeProgramVectorKernel(heapBase, data, length, INVALID_PROGRAM_INTEGER);
        }
        return record;
    }

    function allocateBackedProgramDataKernel(heapBase, state, type, length, bytes) {
        var record = reserveBackedProgramDataKernel(heapBase, state, type, bytes);
        if (record === 0) return 0;
        return initializeBackedProgramDataKernel(heapBase, state, record, type, length, bytes);
    }

    function programCreateKernel(heapBase, state, targetCell, registerAddress,
                                 argumentsVector, argumentCount, context,
                                 stringSupport) {
        var codeLength = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 0);
        var constantLength = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 1);
        var bindingLength = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 2);
        var parameterLength = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 3);
        var registerCount = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 4);
        var argumentsSlot = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 5);
        var thisSlot = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 6);
        var selfBindingName = 0;
        var selfNameCell = programArgumentCellKernel(heapBase, argumentsVector, registerAddress, 7);
        if (selfNameCell === 0) return 0;
        if (valueCellTag(0, selfNameCell) === VALUE_TAG_REFERENCE) {
            selfBindingName = valueCellReference(0, selfNameCell);
            if (recordType(heapBase, selfBindingName) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        } else if (valueCellTag(0, selfNameCell) !== VALUE_TAG_NULL &&
                valueCellTag(0, selfNameCell) !== VALUE_TAG_UNDEFINED &&
                !(valueCellTag(0, selfNameCell) === VALUE_TAG_INT32 && valueCellInt32(0, selfNameCell) === -1)) return 0;
        var usesArguments = programBooleanArgumentKernel(
            heapBase, argumentsVector, registerAddress, 8);
        var bindingCount = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 9);
        var strictProgram = programBooleanArgumentKernel(
            heapBase, argumentsVector, registerAddress, 10);
        var evalProgram = programBooleanArgumentKernel(
            heapBase, argumentsVector, registerAddress, 11);
        var sourceProgram = 0;
        if (argumentCount > 12) {
            var contextAnchorCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 12);
            if (contextAnchorCell === 0) return 0;
            var contextAnchorTag = valueCellTag(0, contextAnchorCell);
            if (contextAnchorTag !== VALUE_TAG_UNDEFINED &&
                    contextAnchorTag !== VALUE_TAG_NULL) {
                if (contextAnchorTag !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
                var contextAnchor = valueCellReference(0, contextAnchorCell);
                if (recordType(heapBase, contextAnchor) !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
                context = functionHomeContext(heapBase, contextAnchor);
                if (context === 0) return 0;
            }
        }
        if (argumentCount > 13) {
            var sourceCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 13);
            if (sourceCell === 0) return 0;
            var sourceTag = valueCellTag(0, sourceCell);
            if (sourceTag === RecordLayout.VALUE_TAG_REFERENCE) {
                sourceProgram = valueCellReference(0, sourceCell);
                if (recordType(heapBase, sourceProgram) !== RecordLayout.HEAP_TYPE_STRING) {
                    return 0;
                }
            } else if (sourceTag !== VALUE_TAG_NULL) return 0;
        }
        var debugReference = 0;
        if (argumentCount > 14) {
            var debugCell = programArgumentCellKernel(heapBase, argumentsVector, registerAddress, 14);
            if (valueCellTag(0, debugCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
            debugReference = valueCellReference(0, debugCell);
            if (recordType(heapBase, debugReference) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
        }
        if (codeLength < 0) return 0;
        if (constantLength < 0) return 0;
        if (bindingLength < 0) return 0;
        if (parameterLength < 0) return 0;
        if (registerCount < 0) return 0;
        if (bindingCount < 0) return 0;
        if (argumentsSlot === INVALID_PROGRAM_INTEGER) return 0;
        if (thisSlot === INVALID_PROGRAM_INTEGER) return 0;
        if (usesArguments < 0) return 0;
        if (strictProgram < 0) return 0;
        if (evalProgram < 0) return 0;
        var bytecodeBytes = (BYTECODE_FIXED_BYTES + codeLength * 4 + 7) & -8;
        var constantBytes = 24 + constantLength * RecordLayout.VALUE_CELL_BYTES;
        var constantMapBytes = integerVectorRecordBytesKernel(constantLength);
        var bindingBytes = integerVectorRecordBytesKernel(bindingLength);
        var parameterBytes = integerVectorRecordBytesKernel(parameterLength);
        var bindingNamesLength = 0;
        if (bindingLength === 0) bindingNamesLength = bindingCount;
        var bindingNamesBytes = 0;
        if (bindingNamesLength > 0) bindingNamesBytes =
            VECTOR_FIXED_BYTES + bindingNamesLength * RecordLayout.VALUE_CELL_BYTES;
        var callableBytes = programCallableRecordBytesKernel(strictProgram, selfBindingName);
        var backedCode = 0;
        var backedConstants = 0;
        var externalBytes = 0;
        if (bytecodeBytes >= RecordLayout.LARGE_BUFFER_BYTES) {
            backedCode = 1;
            if (bufferBackingRecordBytesKernel(heapBase, state, bytecodeBytes) === BUFFER_BACKING_DATA) externalBytes = externalBytes + bytecodeBytes;
        }
        if (constantBytes >= RecordLayout.LARGE_BUFFER_BYTES) {
            backedConstants = 1;
            if (bufferBackingRecordBytesKernel(heapBase, state, constantBytes) === BUFFER_BACKING_DATA) externalBytes = externalBytes + constantBytes;
        }
        /* Preflight both external payloads together. Otherwise a retry could
         * repeatedly fit the first but exceed pressure on the second. */
        if (externalBytes > 0 && reserveExternalBufferKernel(heapBase, state, externalBytes) === 0) return 2;
        var programAllocationBytes = bytecodeBytes + constantBytes + constantMapBytes +
            bindingBytes + parameterBytes + bindingNamesBytes + PROGRAM_RECORD_BYTES +
            callableBytes;
        if (programAllocationBytes < bytecodeBytes) return 0;
        var contiguous = 0;
        if (backedCode === 0 && backedConstants === 0) contiguous = reserveNativeAllocationKernel(heapBase, state, programAllocationBytes);
        var bytecode = engineHeapBump(heapBase, state);
        var constants = bytecode + bytecodeBytes;
        var constantRegisters = constants + constantBytes;
        var bindingRegisters = constantRegisters + constantMapBytes;
        var parameters = bindingRegisters + bindingBytes;
        var bindingNames = parameters + parameterBytes;
        var program = bindingNames + bindingNamesBytes;
        var callable = program + PROGRAM_RECORD_BYTES;
        if (contiguous === 0) {
            /* These records are independently addressed by named fields.
             * Requiring their sum to fit one hole was an unnecessary extra
             * constraint on an otherwise valid nonmoving heap. */
            setEngineAllocationFailed(heapBase, state, 0);
            if (backedCode !== 0) bytecode = reserveBackedProgramDataKernel(heapBase, state,
                RecordLayout.HEAP_TYPE_BYTECODE, bytecodeBytes);
            else bytecode = reserveUnpublishedProgramRecordKernel(heapBase, state, bytecodeBytes);
            if (bytecode === 0) return 2;
            if (backedConstants !== 0) constants = reserveBackedProgramDataKernel(heapBase, state,
                RecordLayout.HEAP_TYPE_VALUE_VECTOR, constantBytes);
            else constants = reserveUnpublishedProgramRecordKernel(heapBase, state, constantBytes);
            if (constants === 0) return 2;
            constantRegisters = reserveUnpublishedProgramRecordKernel(heapBase, state, constantMapBytes);
            if (constantRegisters === 0) return 2;
            bindingRegisters = reserveUnpublishedProgramRecordKernel(heapBase, state, bindingBytes);
            if (bindingRegisters === 0) return 2;
            parameters = reserveUnpublishedProgramRecordKernel(heapBase, state, parameterBytes);
            if (parameters === 0) return 2;
            bindingNames = 0;
            if (bindingNamesBytes > 0) {
                bindingNames = reserveUnpublishedProgramRecordKernel(heapBase, state, bindingNamesBytes);
                if (bindingNames === 0) return 2;
            }
            program = reserveUnpublishedProgramRecordKernel(heapBase, state, PROGRAM_RECORD_BYTES);
            if (program === 0) return 2;
            callable = reserveUnpublishedProgramRecordKernel(heapBase, state, callableBytes);
            if (callable === 0) return 2;
        }
        var end = callable + callableBytes;
        if (end < callable) return 0;
        if (end > engineHeapLimit(heapBase, state)) return 2;
        /* All native reservations have succeeded. The combined external
         * preflight above can now be consumed without a later heap miss
         * stranding a partially initialized external backing on retry. */
        if (backedCode !== 0) {
            if (initializeBackedProgramDataKernel(heapBase, state, bytecode,
                    RecordLayout.HEAP_TYPE_BYTECODE, codeLength, bytecodeBytes) === 0) return 2;
        }
        if (backedConstants !== 0) {
            if (initializeBackedProgramDataKernel(heapBase, state, constants,
                    RecordLayout.HEAP_TYPE_VALUE_VECTOR, constantLength, constantBytes) === 0) return 2;
        }
        if (backedCode === 0) {
        setRecordType(heapBase, bytecode, RecordLayout.HEAP_TYPE_BYTECODE);
        setRecordSize(heapBase, bytecode, bytecodeBytes);
        setRecordMark(heapBase, bytecode, 0);
        setRecordFlags(heapBase, bytecode, 0);
        setBytecodeLength(heapBase, bytecode, codeLength);
        setBytecodeExecutionCache(heapBase, bytecode, 0);
        var index = 0;
        while (index < codeLength) {
            store32(bytecodeWordAddress(heapBase, bytecode, index), 0);
            index = index + 1;
        }
        }
        var initializedBytes = 0;
        if (backedConstants === 0) initializedBytes = initializeProgramVectorKernel(
            heapBase, constants, constantLength, INVALID_PROGRAM_INTEGER);
        initializedBytes = initializeIntegerVectorKernel(
            heapBase, constantRegisters, constantLength, -1);
        initializedBytes = initializeIntegerVectorKernel(
            heapBase, bindingRegisters, bindingLength, -1);
        initializedBytes = initializeIntegerVectorKernel(
            heapBase, parameters, parameterLength, -1);
        if (bindingNamesLength > 0) initializedBytes = initializeProgramVectorKernel(
            heapBase, bindingNames, bindingNamesLength, 0);
        setRecordType(heapBase, program, RecordLayout.HEAP_TYPE_PROGRAM);
        setRecordSize(heapBase, program, PROGRAM_RECORD_BYTES);
        setRecordMark(heapBase, program, 0);
        setRecordFlags(heapBase, program, 0);
        setProgramBytecode(heapBase, program, bytecode);
        setProgramConstants(heapBase, program, constants);
        setProgramConstantRegisters(heapBase, program, constantRegisters);
        if (bindingLength === 0) {
            setProgramBindingRegisters(heapBase, program, 0);
        } else setProgramBindingRegisters(heapBase, program, bindingRegisters);
        setProgramParameterSlots(heapBase, program, parameters);
        setProgramRegisterCount(heapBase, program, registerCount);
        setProgramArgumentsSlot(heapBase, program, argumentsSlot);
        setProgramThisSlot(heapBase, program, thisSlot);
        setProgramSelfBindingName(heapBase, program, selfBindingName);
        setProgramMetadata(heapBase, program, 0);
        setProgramFlags(heapBase, program,
            usesArguments * PROGRAM_FLAG_USES_ARGUMENTS |
            strictProgram * PROGRAM_FLAG_STRICT | evalProgram * PROGRAM_FLAG_EVAL_CODE);
        setProgramBindingCount(heapBase, program, bindingCount);
        setProgramSource(heapBase, program, sourceProgram);
        setProgramDebugReference(heapBase, program, debugReference);
        setProgramActivationLayout(heapBase, program, 0);
        setProgramBindingIndex(heapBase, program, 0);
        setProgramReserved(heapBase, program, 0);
        if (bindingNamesLength === 0) setProgramBindingNames(heapBase, program, 0);
        else setProgramBindingNames(heapBase, program, bindingNames);
        initializedBytes = initializeProgramCallableKernel(
            heapBase, callable, program, context, stringSupport);
        setEngineHeapBump(heapBase, state, end);
        setValueCellReference(targetCell, callable);
        return 1;
    }

    function programCallableKernel(heapBase, argumentsVector, registerAddress) {
        var cell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (cell === 0) return 0;
        if (valueCellTag(0, cell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var callable = valueCellReference(0, cell);
        if (recordType(heapBase, callable) !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
            return 0;
        }
        return callable;
    }

    /* All payload words remain zero. The platform bulk operation is ordinary
     * libc through the guest engine's own FFI, never a host-VM callback. The
     * JS memory-adapter backend retains the direct field-writing algorithm. */
    function initializeRegisterBankKernel(heapBase, state, registers, count) {
        var services = enginePlatformServices(heapBase, state);
        var memsetPointer = platformMemsetPointer(heapBase, services);
        var index = 0;
        if (memsetPointer !== 0) {
            callNativeI32(memsetPointer, registers, 0, count * RecordLayout.VALUE_CELL_BYTES);
            while (index < count) {
                setValueCellTag(0, valueCellAddress(0, registers, index), VALUE_TAG_UNDEFINED);
                index = index + 1;
            }
        } else {
            while (index < count) {
                setValueCellUndefined(valueCellAddress(0, registers, index));
                index = index + 1;
            }
        }
        return 0;
    }

    function executionProgramConstantsKernel(heapBase, state, program) {
        var pool = programConstants(heapBase, program);
        if (recordType(heapBase, pool) === RecordLayout.HEAP_TYPE_VALUE_VECTOR &&
                (recordFlags(heapBase, pool) & RecordLayout.VECTOR_BACKED_FLAG) !== 0) {
            return programVectorDataOffsetKernel(heapBase, pool) - RecordLayout.VECTOR_CELLS;
        }
        if (recordType(heapBase, pool) !== RecordLayout.HEAP_TYPE_CONSTANT_POOL) return pool;
        var cached = constantPoolExecutionCache(heapBase, pool);
        if (cached !== 0) return cached;
        return prepareConstantPoolKernel(heapBase, state, pool);
    }

    function prepareConstantPoolKernel(heapBase, state, pool) {
        var count = constantPoolLength(heapBase, pool);
        var bytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var cached = engineHeapBump(heapBase, state);
        initializeProgramVectorKernel(heapBase, cached, count, INVALID_PROGRAM_INTEGER);
        var data = pool + RecordLayout.CONSTANT_POOL_TAGS +
            ((count + RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT));
        var highData = data + count * RecordLayout.CONSTANT_POOL_PAYLOAD_BYTES;
        var doubleIndex = 0;
        var index = 0;
        while (index < count) {
            var cell = vectorCellAddress(heapBase, cached, index);
            var tag = constantPoolTag(heapBase, pool, index);
            var high = 0;
            if (tag === VALUE_TAG_DOUBLE) {
                high = constantPoolHighWord(heapBase, highData, doubleIndex);
                doubleIndex = doubleIndex + 1;
            }
            setValueCellDoubleBits(cell, constantPoolLowWord(heapBase, data, index),
                high);
            setValueCellTag(0, cell, tag);
            index = index + 1;
        }
        setEngineHeapBump(heapBase, state, cached + bytes);
        setConstantPoolExecutionCache(heapBase, pool, cached);
        return cached;
    }

    function copyProgramRegisterConstantsKernel(heapBase, constants, mapping, registers) {
        var count = integerVectorLength(heapBase, mapping);
        var index = 0;
        while (index < count) {
            var target = integerVectorValue(heapBase, mapping, index);
            if (target >= 0) {
                copyValueCell(valueCellAddress(0, registers, target),
                    vectorCellAddress(heapBase, constants, index));
            }
            index = index + 1;
        }
        return 0;
    }

    /* Prepare immutable activation layout once, before call allocation. A
     * single reservation owns the tuple, register template and formal-offset
     * table; publication is last, with no callback/collection during commit. */
    function prepareProgramActivationLayoutKernel(heapBase, state, program) {
        var cached = programActivationLayout(heapBase, program);
        if (cached !== 0) return cached;
        if (prepareProgramBindingIndexKernel(heapBase, state, program) === 0) return 0;
        var constants = executionProgramConstantsKernel(heapBase, state, program);
        if (constants === 0) return 0;
        var count = programRegisterCount(heapBase, program);
        var parameters = programParameterSlots(heapBase, program);
        var parameterCount = integerVectorLength(heapBase, parameters);
        var layoutBytes = VECTOR_FIXED_BYTES + ActivationLayout.COUNT * RecordLayout.VALUE_CELL_BYTES;
        var offsetBytes = integerVectorRecordBytesKernel(parameterCount);
        var registerBytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        var bytes = layoutBytes + offsetBytes + registerBytes;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        cached = engineHeapBump(heapBase, state);
        var offsets = cached + layoutBytes;
        var registers = offsets + offsetBytes;
        initializeProgramVectorKernel(heapBase, cached, ActivationLayout.COUNT, INVALID_PROGRAM_INTEGER);
        initializeIntegerVectorKernel(heapBase, offsets, parameterCount, 0);
        initializeProgramVectorKernel(heapBase, registers, count, INVALID_PROGRAM_INTEGER);
        var cells = vectorCellAddress(heapBase, registers, 0);
        initializeRegisterBankKernel(heapBase, state, cells, count);
        copyProgramRegisterConstantsKernel(heapBase, constants,
            programConstantRegisters(heapBase, program), cells);
        var bindings = programBindingRegisters(heapBase, program);
        var parameter = 0;
        while (parameter < parameterCount) {
            setIntegerVectorValue(heapBase, offsets, parameter,
                activationBindingOffsetKernel(heapBase, bindings,
                    integerVectorValue(heapBase, parameters, parameter)));
            parameter++;
        }
        setValueCellReference(vectorCellAddress(heapBase, cached, ActivationLayout.REGISTERS), registers);
        setValueCellReference(vectorCellAddress(heapBase, cached, ActivationLayout.PARAMETER_OFFSETS), offsets);
        setValueCellInt32(vectorCellAddress(heapBase, cached, ActivationLayout.THIS_OFFSET),
            activationBindingOffsetKernel(heapBase, bindings, programThisSlot(heapBase, program)));
        setValueCellInt32(vectorCellAddress(heapBase, cached, ActivationLayout.ARGUMENTS_OFFSET),
            activationBindingOffsetKernel(heapBase, bindings, programArgumentsSlot(heapBase, program)));
        setEngineHeapBump(heapBase, state, cached + bytes);
        setProgramActivationLayout(heapBase, program, cached);
        return cached;
    }

    function copyActivationRegistersKernel(heapBase, layout, registers) {
        var template = activationRegisters(heapBase, layout);
        copyValueCells(registers, vectorCellAddress(heapBase, template, 0),
            vectorLength(heapBase, template));
        return 0;
    }

    function programSetCodeKernel(heapBase, state, targetCell, registerAddress,
                                  argumentsVector) {
        var callable = programCallableKernel(
            heapBase, argumentsVector, registerAddress);
        var index = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 1);
        var value = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 2);
        var sourceCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 2);
        var sourceVector = 0;
        var sourceWordPointer = 0;
        var writeCount = 1;
        if (callable === 0) return 0;
        if (index < 0) return 0;
        if (sourceCell !== 0 && valueCellTag(0, sourceCell) === RecordLayout.VALUE_TAG_REFERENCE) {
            var sourceArray = valueCellReference(0, sourceCell);
            if (recordType(heapBase, sourceArray) === RecordLayout.HEAP_TYPE_BUFFER_VIEW) {
                if (bufferViewKind(heapBase, sourceArray) !== BUFFER_KIND_INT32) return 0;
                sourceWordPointer = bufferBackingPointer(heapBase,
                    bufferViewBacking(heapBase, sourceArray));
                if (sourceWordPointer === 0) return 0;
                sourceWordPointer = sourceWordPointer + bufferViewOffset(heapBase, sourceArray);
                writeCount = bufferViewLength(heapBase, sourceArray);
            } else {
                if (recordType(heapBase, sourceArray) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
                sourceVector = arrayElements(heapBase, sourceArray);
                writeCount = vectorLength(heapBase, sourceVector);
                /* Dense integer arrays need validation; typed word views
                 * already guarantee integer elements without coercion. */
                var checkedWord = 0;
                while (checkedWord < writeCount) {
                    if (valueCellTag(0, vectorCellAddress(heapBase, sourceVector,
                            checkedWord)) !== VALUE_TAG_INT32) return 0;
                    checkedWord = checkedWord + 1;
                }
            }
        } else if (value === INVALID_PROGRAM_INTEGER) return 0;
        var program = functionMetadata(heapBase, callable);
        var bytecode = programBytecode(heapBase, program);
        var codeLength = bytecodeLength(heapBase, bytecode);
        if (index > codeLength || writeCount > codeLength - index) return 0;
        if ((recordFlags(heapBase, bytecode) & RecordLayout.BYTECODE_COMPACT_FLAG) !== 0) {
            var writable = 0;
            if (BYTECODE_REGISTER_SCALE === RecordLayout.VALUE_CELL_BYTES) {
                writable = bytecodeExecutionCache(heapBase, bytecode);
            }
            if (writable === 0) {
                var length = bytecodeLength(heapBase, bytecode);
                var bytes = (BYTECODE_FIXED_BYTES + length * RecordLayout.HEAP_WORD_BYTES +
                    RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
                if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
                writable = engineHeapBump(heapBase, state);
                setRecordType(heapBase, writable, RecordLayout.HEAP_TYPE_BYTECODE);
                setRecordSize(heapBase, writable, bytes);
                setRecordMark(heapBase, writable, 0);
                setRecordFlags(heapBase, writable, 0);
                setBytecodeLength(heapBase, writable, length);
                setBytecodeExecutionCache(heapBase, writable, 0);
                var word = 0;
                while (word < length) {
                    store32(bytecodeWordAddress(heapBase, writable, word),
                        canonicalBytecodeWordKernel(heapBase, bytecode, word));
                    word = word + 1;
                }
                setEngineHeapBump(heapBase, state, writable + bytes);
            }
            setProgramBytecode(heapBase, program, writable);
            bytecode = writable;
        }
        var codeWriteAddress = heapBase + programBytecodeDataOffsetKernel(heapBase, bytecode);
        if (sourceWordPointer !== 0) {
            var copiedPackedWord = 0;
            while (copiedPackedWord < writeCount) {
                store32(codeWriteAddress + (index + copiedPackedWord) * RecordLayout.HEAP_WORD_BYTES,
                    loadRaw32(sourceWordPointer + copiedPackedWord * RecordLayout.HEAP_WORD_BYTES));
                copiedPackedWord = copiedPackedWord + 1;
            }
        } else if (sourceVector === 0) {
            store32(codeWriteAddress + index * RecordLayout.HEAP_WORD_BYTES, value);
        } else {
            var copiedWord = 0;
            while (copiedWord < writeCount) {
                store32(codeWriteAddress + (index + copiedWord) * RecordLayout.HEAP_WORD_BYTES,
                    valueCellInt32(0, vectorCellAddress(heapBase, sourceVector, copiedWord)));
                copiedWord = copiedWord + 1;
            }
        }
        setBytecodeExecutionCache(heapBase, bytecode, 0);
        setValueCellReference(targetCell, callable);
        return 1;
    }

    function programSetConstantKernel(heapBase, state, targetCell, registerAddress,
                                     argumentsVector) {
        var callable = programCallableKernel(
            heapBase, argumentsVector, registerAddress);
        var index = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 1);
        var source = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 2);
        if (callable === 0) return 0;
        if (index < 0) return 0;
        if (source === 0) return 0;
        var program = functionMetadata(heapBase, callable);
        var constants = executionProgramConstantsKernel(heapBase, state, program);
        if (constants === 0) return 0;
        if (index >= vectorLength(heapBase, constants)) return 0;
        setProgramActivationLayout(heapBase, program, 0);
        var target = vectorCellAddress(heapBase, constants, index);
        copyValueCell(target, source);
        var canonicalized = canonicalizeNumberCellKernel(target);
        if (valueCellTag(0, target) === RecordLayout.VALUE_TAG_REFERENCE) {
            var reference = valueCellReference(0, target);
            if (recordType(heapBase, reference) === RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) {
                setValueCellReference(
                    target, functionMetadata(heapBase, reference));
            }
        }
        setValueCellReference(targetCell, callable);
        return 1;
    }

    /* Publication is the metadata boundary: reserve/normalize first, validate
     * every register, then replace the constant and invalidate its template.
     * A failed reservation retries the untouched builder operation. */
    function programSetArgumentListKernel(heapBase, state, targetCell,
            registerAddress, argumentsVector) {
        var callable = programCallableKernel(heapBase, argumentsVector, registerAddress);
        var index = programIntArgumentKernel(heapBase, state, argumentsVector, registerAddress, 1);
        var source = programArgumentCellKernel(heapBase, argumentsVector, registerAddress, 2);
        if (callable === 0 || index < 0 || source === 0) return 0;
        if (valueCellTag(0, source) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var program = functionMetadata(heapBase, callable);
        var constants = executionProgramConstantsKernel(heapBase, state, program);
        if (constants === 0 || index >= vectorLength(heapBase, constants)) return 0;
        var packed = argumentRegisterVectorKernel(heapBase, state, valueCellReference(0, source));
        if (packed === 0) return 0;
        var count = integerVectorLength(heapBase, packed), position = 0;
        var registerCount = programRegisterCount(heapBase, program);
        while (position < count) {
            var register = integerVectorValue(heapBase, packed, position);
            if (register < 0 || register >= registerCount) return 0;
            position++;
        }
        setValueCellReference(vectorCellAddress(heapBase, constants, index), packed);
        setProgramActivationLayout(heapBase, program, 0);
        setValueCellReference(targetCell, callable);
        return 1;
    }

    function programSetBindingNameKernel(heapBase, target, registers, argumentsVector) {
        var callable = programCallableKernel(heapBase, argumentsVector, registers);
        if (callable === 0) return 0;
        var indexCell = programArgumentCellKernel(heapBase, argumentsVector, registers, 1);
        var nameCell = programArgumentCellKernel(heapBase, argumentsVector, registers, 2);
        if (indexCell === 0 || nameCell === 0) return 0;
        if (valueCellTag(0, indexCell) !== VALUE_TAG_INT32 ||
                valueCellTag(0, nameCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var name = valueCellReference(0, nameCell), index = valueCellInt32(0, indexCell);
        if (recordType(heapBase, name) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var names = programBindingNames(heapBase, functionMetadata(heapBase, callable));
        if (names === 0 || index < 0 || index >= vectorLength(heapBase, names)) return 0;
        copyValueCell(vectorCellAddress(heapBase, names, index), nameCell);
        setProgramBindingIndex(heapBase, functionMetadata(heapBase, callable), 0);
        setProgramActivationLayout(heapBase, functionMetadata(heapBase, callable), 0);
        setValueCellReference(target, callable);
        return 1;
    }

    function programSetVectorKernel(heapBase, state, targetCell, registerAddress,
                                   argumentsVector) {
        var callable = programCallableKernel(
            heapBase, argumentsVector, registerAddress);
        var kind = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 1);
        var index = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 2);
        var value = programIntArgumentKernel(
            heapBase, state, argumentsVector, registerAddress, 3);
        if (callable === 0) return 0;
        if (kind < 0) return 0;
        if (kind > 2) return 0;
        if (index < 0) return 0;
        if (value === INVALID_PROGRAM_INTEGER) return 0;
        var program = functionMetadata(heapBase, callable);
        var vector = 0;
        if (kind === 0) vector = programConstantRegisters(heapBase, program);
        else if (kind === 1) vector = programBindingRegisters(heapBase, program);
        else vector = programParameterSlots(heapBase, program);
        if (vector === 0) return 0;
        if (index >= integerVectorLength(heapBase, vector)) return 0;
        if ((recordFlags(heapBase, vector) & RecordLayout.VECTOR_SHARED_METADATA_FLAG) !== 0) {
            var count = integerVectorLength(heapBase, vector);
            var bytes = integerVectorRecordBytesKernel(count);
            if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
            var writable = engineHeapBump(heapBase, state);
            initializeIntegerVectorKernel(heapBase, writable, count,
                INVALID_PROGRAM_INTEGER);
            var element = 0;
            while (element < count) {
                setIntegerVectorValue(heapBase, writable, element,
                    integerVectorValue(heapBase, vector, element));
                element = element + 1;
            }
            setEngineHeapBump(heapBase, state, writable + bytes);
            if (kind === 0) setProgramConstantRegisters(heapBase, program, writable);
            else if (kind === 1) setProgramBindingRegisters(heapBase, program, writable);
            else setProgramParameterSlots(heapBase, program, writable);
            vector = writable;
        }
        setIntegerVectorValue(heapBase, vector, index, value);
        setProgramActivationLayout(heapBase, program, 0);
        setValueCellReference(targetCell, callable);
        return 1;
    }

    /* Shared join implementation for explicit join and guarded implicit
     * Array string conversion. Returns 1 on success, 2 on allocation failure,
     * and 0 when an element requires observable guest conversion. */
    /* Convert only primitive values, without mutating the source array or
     * running user code. Ordinary integer/string joins never allocate this
     * temporary vector. Allocation cannot collect inline; a failed conversion
     * returns before the caller retries at an ordinary GC safe point. */
    function joinPrimitiveVectorKernel(heapBase, state, source, stringSupport) {
        var count = vectorLength(heapBase, source), index = 0;
        while (index < count) {
            var sourceCell = vectorCellAddress(heapBase, source, index);
            if (valueCellTag(0, sourceCell) === RecordLayout.VALUE_TAG_REFERENCE &&
                    recordType(heapBase, valueCellReference(0, sourceCell)) !== RecordLayout.HEAP_TYPE_STRING) return 0;
            index = index + 1;
        }
        var bytes = VECTOR_FIXED_BYTES + count * RecordLayout.VALUE_CELL_BYTES;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 0;
        var result = engineHeapBump(heapBase, state);
        initializeProgramVectorKernel(heapBase, result, count, 0);
        setEngineHeapBump(heapBase, state, result + bytes);
        index = 0;
        while (index < count) {
            var target = vectorCellAddress(heapBase, result, index);
            sourceCell = vectorCellAddress(heapBase, source, index);
            var tag = valueCellTag(0, sourceCell);
            if (tag === VALUE_TAG_DOUBLE) {
                if (numberCellToStringKernel(heapBase, state, target, sourceCell,
                        tag, enginePlatformServices(heapBase, state)) !== 1) return 0;
            } else if (tag === VALUE_TAG_TRUE || tag === VALUE_TAG_FALSE) {
                var supportIndex = RuntimeSupportLayout.FALSE_STRING;
                if (tag === VALUE_TAG_TRUE) supportIndex = RuntimeSupportLayout.TRUE_STRING;
                copyValueCell(target, vectorCellAddress(heapBase, stringSupport, supportIndex));
            } else copyValueCell(target, sourceCell);
            index = index + 1;
        }
        return result;
    }

    function arrayJoinKernel(heapBase, state, targetCell, joinArray, joinSeparator, stringSupport) {
        if (recordType(heapBase, joinArray) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
        if (arrayLength(heapBase, joinArray) !== vectorLength(heapBase, arrayElements(heapBase, joinArray))) return 0;
        var joinValid = 1, joinAllocationFailed = 0;
            var joinVector = 0;
            var joinLength = 0;
            var joinSeparatorLength = 0;
            var joinCharacterLength = 0;
            if (joinValid === 1) {
                joinVector = arrayElements(heapBase, joinArray);
                joinLength = vectorLength(heapBase, joinVector);
            }
            var joinMaximumCharacters = 0;
            if (joinValid === 1) {
                joinSeparatorLength = stringLength(
                    heapBase, joinSeparator);
                /* Measure against the representable record size, not merely
                 * the active arena's remaining suffix. The allocator below
                 * can switch to another reclaimed region or the native tail;
                 * rejecting here forced every subsequent join through host
                 * semantics as soon as one arena became nearly full. */
                joinMaximumCharacters = divideI32(
                    MAX_SIGNED_INT32 - STRING_CHARS - 7, 2);
            }
            var joinMeasureIndex = 0;
            while (joinMeasureIndex < joinLength) {
                if (joinMeasureIndex > 0) {
                    if (joinSeparatorLength >
                        joinMaximumCharacters - joinCharacterLength) {
                        joinValid = 0;
                        joinAllocationFailed = 1;
                        joinMeasureIndex = joinLength;
                    } else {
                        joinCharacterLength = joinCharacterLength +
                            joinSeparatorLength;
                    }
                }
                var joinMeasureCell = heapBase + joinVector +
                    RecordLayout.VECTOR_CELLS +
                    joinMeasureIndex * RecordLayout.VALUE_CELL_BYTES;
                var joinMeasureTag = 0;
                if (joinMeasureIndex < joinLength) {
                    joinMeasureTag = valueCellTag(0, joinMeasureCell);
                    if (joinMeasureTag === 0) {
                        /* A hole is Get, not an own-storage-only read. The
                         * generic algorithm observes inherited indexed values. */
                        var joinAncestor = objectPrototypeReferenceKernel(heapBase, joinArray);
                        while (joinAncestor !== 0) {
                            if (indexedOwnPropertyDescriptorKernel(heapBase, state, joinAncestor, joinMeasureIndex) !== 0) return 0;
                            if (recordType(heapBase, joinAncestor) === RecordLayout.HEAP_TYPE_ARRAY &&
                                arrayHasOwnElementKernel(heapBase, joinAncestor, joinMeasureIndex) !== 0) return 0;
                            joinAncestor = objectPrototypeReferenceKernel(heapBase, joinAncestor);
                        }
                    }
                    if (joinMeasureTag === VALUE_TAG_DOUBLE ||
                            joinMeasureTag === VALUE_TAG_TRUE || joinMeasureTag === VALUE_TAG_FALSE) {
                        var primitiveVector = joinPrimitiveVectorKernel(heapBase, state, joinVector, stringSupport);
                        if (primitiveVector === 0) {
                            if (engineAllocationFailed(heapBase, state) !== 0) return 2;
                            return 0;
                        }
                        joinVector = primitiveVector;
                        joinMeasureCell = vectorCellAddress(heapBase, joinVector, joinMeasureIndex);
                        joinMeasureTag = valueCellTag(0, joinMeasureCell);
                    }
                }
                if (joinMeasureIndex < joinLength) {
                if (joinMeasureTag === RecordLayout.VALUE_TAG_REFERENCE) {
                    var joinMeasureString = valueCellReference(
                        0, joinMeasureCell);
                    if (recordType(heapBase, joinMeasureString) !==
                        RecordLayout.HEAP_TYPE_STRING) joinValid = 0;
                    if (joinValid === 1) {
                        var joinElementCharacters = stringLength(
                            heapBase, joinMeasureString);
                        if (joinElementCharacters >
                            joinMaximumCharacters -
                            joinCharacterLength) {
                            joinValid = 0;
                            joinAllocationFailed = 1;
                        } else {
                            joinCharacterLength =
                                joinCharacterLength +
                                joinElementCharacters;
                        }
                    }
                } else if (joinMeasureTag === VALUE_TAG_INT32) {
                    var integerCharacters = integerDecimalLengthKernel(
                        valueCellInt32(0, joinMeasureCell));
                    if (integerCharacters > joinMaximumCharacters - joinCharacterLength) {
                        joinValid = 0;
                        joinAllocationFailed = 1;
                    } else joinCharacterLength = joinCharacterLength + integerCharacters;
                } else if (joinMeasureTag !== 0) {
                    if (joinMeasureTag !== VALUE_TAG_UNDEFINED) {
                        if (joinMeasureTag !== VALUE_TAG_NULL) {
                            joinValid = 0;
                        }
                    }
                }
                }
                joinMeasureIndex = joinMeasureIndex + 1;
            }
            var joinBytes = 0;
            var joinResult = 0;
            if (joinValid === 1) {
                joinBytes = (STRING_CHARS +
                             joinCharacterLength * 2 + 7) & -8;
                if (reserveNativeAllocationKernel(
                        heapBase, state, joinBytes) === 0) {
                    joinValid = 0;
                    joinAllocationFailed = 1;
                }
                joinResult = engineHeapBump(heapBase, state);
                if (joinResult + joinBytes >
                    engineHeapLimit(heapBase, state)) {
                    joinValid = 0;
                    joinAllocationFailed = 1;
                }
            }
            if (joinValid === 1) {
                setRecordType(heapBase, joinResult, RecordLayout.HEAP_TYPE_STRING);
                setRecordSize(heapBase, joinResult, joinBytes);
                setRecordMark(heapBase, joinResult, 0);
                setRecordFlags(heapBase, joinResult, 0);
                setStringLength(heapBase, joinResult,
                                joinCharacterLength);
                var joinOutputIndex = 0;
                var joinElementIndex = 0;
                while (joinElementIndex < joinLength) {
                    var joinCopySource = 0;
                    var joinCopyLength = 0;
                    if (joinElementIndex > 0) {
                        joinCopySource = joinSeparator;
                        joinCopyLength = joinSeparatorLength;
                    }
                    var joinCopyIndex = 0;
                    while (joinCopyIndex < joinCopyLength) {
                        var joinCode = stringCharacterCodeUnit(
                            heapBase, joinCopySource,
                            joinCopyIndex) & 65535;
                        setStringCharacterByte(heapBase, joinResult,
                            joinOutputIndex * 2, joinCode & 255);
                        setStringCharacterByte(heapBase, joinResult,
                            joinOutputIndex * 2 + 1,
                            (joinCode >>> 8) & 255);
                        joinOutputIndex = joinOutputIndex + 1;
                        joinCopyIndex = joinCopyIndex + 1;
                    }
                    var joinElementCell = heapBase + joinVector +
                        RecordLayout.VECTOR_CELLS +
                        joinElementIndex * RecordLayout.VALUE_CELL_BYTES;
                    if (valueCellTag(0, joinElementCell) ===
                        RecordLayout.VALUE_TAG_REFERENCE) {
                        joinCopySource = valueCellReference(
                            0, joinElementCell);
                        joinCopyLength = stringLength(
                            heapBase, joinCopySource);
                        joinCopyIndex = 0;
                        while (joinCopyIndex < joinCopyLength) {
                            joinCode = stringCharacterCodeUnit(
                                heapBase, joinCopySource,
                                joinCopyIndex) & 65535;
                            setStringCharacterByte(heapBase, joinResult,
                                joinOutputIndex * 2, joinCode & 255);
                            setStringCharacterByte(heapBase, joinResult,
                                joinOutputIndex * 2 + 1,
                                (joinCode >>> 8) & 255);
                            joinOutputIndex = joinOutputIndex + 1;
                            joinCopyIndex = joinCopyIndex + 1;
                        }
                    } else if (valueCellTag(0, joinElementCell) === VALUE_TAG_INT32) {
                        var joinInteger = valueCellInt32(0, joinElementCell);
                        var joinIntegerLength = integerDecimalLengthKernel(joinInteger);
                        var joinIntegerIndex = 0;
                        while (joinIntegerIndex < joinIntegerLength) {
                            joinCode = integerDecimalCodeUnitKernel(
                                joinInteger, joinIntegerIndex);
                            setStringCharacterByte(heapBase, joinResult,
                                joinOutputIndex * 2, joinCode);
                            setStringCharacterByte(heapBase, joinResult,
                                joinOutputIndex * 2 + 1, 0);
                            joinOutputIndex = joinOutputIndex + 1;
                            joinIntegerIndex = joinIntegerIndex + 1;
                        }
                    }
                    joinElementIndex = joinElementIndex + 1;
                }
                initializeUnhashedStringKernel(heapBase, joinResult);
                setEngineHeapBump(heapBase, state,
                                  joinResult + joinBytes);
                setValueCellReference(targetCell, joinResult);
                return 1;
            }

        if (joinAllocationFailed === 1) return 2;
        return 0;
    }

    function arraySliceKernel(heapBase, state, targetCell, registerAddress,
                              receiverIndex, argumentsVector, argumentCount,
                              arrayPrototype) {
        if (argumentCount > 2) return 11;
        var receiverCell = registerAddress +
            receiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, receiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 12;
        var sourceArray = valueCellReference(0, receiverCell);
        if (recordType(heapBase, sourceArray) !== RecordLayout.HEAP_TYPE_ARRAY) return 13;
        var sourceVector = arrayElements(heapBase, sourceArray);
        var sourceLength = vectorLength(heapBase, sourceVector);
        var start = 0;
        var end = sourceLength;
        var argumentIndex = 0;
        while (argumentIndex < argumentCount) {
            var argumentCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, argumentIndex);
            if (argumentCell === 0) return 14;
            var argumentTag = valueCellTag(0, argumentCell);
            var argumentValue = 0;
            if (argumentTag === VALUE_TAG_INT32) {
                argumentValue = load32(argumentCell + RecordLayout.VALUE_CELL_LOW);
            } else if (argumentTag === VALUE_TAG_DOUBLE) {
                argumentValue = toInt32F64(loadNumberF64(
                    argumentCell + RecordLayout.VALUE_CELL_LOW, argumentTag));
            } else if (argumentTag === VALUE_TAG_UNDEFINED) {
                if (argumentIndex === 1) argumentValue = sourceLength;
            } else return 15;
            if (argumentIndex === 0) start = argumentValue;
            else end = argumentValue;
            argumentIndex = argumentIndex + 1;
        }
        if (start < 0) start = sourceLength + start;
        if (start < 0) start = 0;
        if (start > sourceLength) start = sourceLength;
        if (end < 0) end = sourceLength + end;
        if (end < 0) end = 0;
        if (end > sourceLength) end = sourceLength;
        if (end < start) end = start;
        var count = end - start;
        var vectorBytes = RecordLayout.VECTOR_CELLS + count * RecordLayout.VALUE_CELL_BYTES;
        var resultBytes = vectorBytes + ARRAY_RECORD_BYTES;
        if (reserveNativeAllocationKernel(
                heapBase, state, resultBytes) === 0) return 2;
        var resultVector = engineHeapBump(heapBase, state);
        var resultArray = resultVector + vectorBytes;
        if (resultArray + ARRAY_RECORD_BYTES >
            engineHeapLimit(heapBase, state)) return 2;
        setRecordType(heapBase, resultVector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, resultVector, vectorBytes);
        setRecordMark(heapBase, resultVector, 0);
        setRecordFlags(heapBase, resultVector, 0);
        setVectorLength(heapBase, resultVector, count);
        setVectorCapacity(heapBase, resultVector, count);
        var copyIndex = 0;
        while (copyIndex < count) {
            var sourceCell = heapBase + sourceVector + RecordLayout.VECTOR_CELLS +
                (start + copyIndex) * RecordLayout.VALUE_CELL_BYTES;
            var resultCell = heapBase + resultVector + RecordLayout.VECTOR_CELLS +
                copyIndex * RecordLayout.VALUE_CELL_BYTES;
            copyValueCell(resultCell, sourceCell);
            copyIndex = copyIndex + 1;
        }
        initializeArrayHeaderKernel(heapBase, resultArray, resultVector, arrayPrototype,
            vectorLength(heapBase, resultVector));
        setEngineHeapBump(heapBase, state,
                          resultArray + ARRAY_RECORD_BYTES);
        setValueCellReference(targetCell, resultArray);
        return 1;
    }

    /* Array.prototype.concat is kept out of the main dispatch kernel.  Apart
     * from making the common operation stay wholly inside the guest, this
     * keeps its loops and temporaries out of every opcode's register-allocation
     * problem.  The helper deliberately implements the general one-level
     * array flattening rule rather than a timer- or demo-specific special
     * case. */
    function arrayConcatKernel(heapBase, state, targetCell, registerAddress,
                               receiverIndex, argumentsVector, argumentCount,
                               arrayPrototype) {
        if (receiverIndex < 0) return 0;
        var receiverCell = registerAddress +
            receiverIndex * RecordLayout.VALUE_CELL_BYTES;
        if (valueCellTag(0, receiverCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var receiverArray = valueCellReference(0, receiverCell);
        if (recordType(heapBase, receiverArray) !== RecordLayout.HEAP_TYPE_ARRAY) return 0;
        var receiverVector = arrayElements(heapBase, receiverArray);
        var receiverLength = vectorLength(heapBase, receiverVector);
        var resultLength = receiverLength;
        var argumentIndex = 0;
        while (argumentIndex < argumentCount) {
            var argumentCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, argumentIndex);
            if (argumentCell === 0) return 0;
            var addedLength = 1;
            if (valueCellTag(0, argumentCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                var argumentReference = valueCellReference(0, argumentCell);
                if (recordType(heapBase, argumentReference) ===
                    RecordLayout.HEAP_TYPE_ARRAY) {
                    addedLength = vectorLength(heapBase,
                        arrayElements(heapBase, argumentReference));
                    if (arrayLength(heapBase, argumentReference) !== addedLength ||
                        arrayPropertyHead(heapBase, argumentReference) !== 0) return 0;
                }
            }
            if (addedLength > RecordLayout.MAX_VECTOR_LENGTH - resultLength) return 0;
            resultLength = resultLength + addedLength;
            argumentIndex = argumentIndex + 1;
        }
        var vectorBytes = RecordLayout.VECTOR_CELLS + resultLength * RecordLayout.VALUE_CELL_BYTES;
        var resultBytes = vectorBytes + ARRAY_RECORD_BYTES;
        if (reserveNativeAllocationKernel(
                heapBase, state, resultBytes) === 0) return 2;
        var resultVector = engineHeapBump(heapBase, state);
        var resultArray = resultVector + vectorBytes;
        if (resultArray + ARRAY_RECORD_BYTES >
            engineHeapLimit(heapBase, state)) return 2;
        setRecordType(heapBase, resultVector, RecordLayout.HEAP_TYPE_VALUE_VECTOR);
        setRecordSize(heapBase, resultVector, vectorBytes);
        setRecordMark(heapBase, resultVector, 0);
        setRecordFlags(heapBase, resultVector, 0);
        setVectorLength(heapBase, resultVector, resultLength);
        setVectorCapacity(heapBase, resultVector, resultLength);
        var resultIndex = 0;
        var sourceIndex = 0;
        while (sourceIndex < receiverLength) {
            var receiverSourceCell = heapBase + receiverVector + RecordLayout.VECTOR_CELLS +
                sourceIndex * RecordLayout.VALUE_CELL_BYTES;
            var receiverTargetCell = heapBase + resultVector + RecordLayout.VECTOR_CELLS +
                resultIndex * RecordLayout.VALUE_CELL_BYTES;
            copyValueCell(receiverTargetCell, receiverSourceCell);
            sourceIndex = sourceIndex + 1;
            resultIndex = resultIndex + 1;
        }
        argumentIndex = 0;
        while (argumentIndex < argumentCount) {
            var concatArgumentCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, argumentIndex);
            if (concatArgumentCell === 0) return 0;
            var concatArray = 0;
            var concatLength = 1;
            var concatVector = 0;
            if (valueCellTag(0, concatArgumentCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                var concatReference = valueCellReference(0,
                    concatArgumentCell);
                if (recordType(heapBase, concatReference) === RecordLayout.HEAP_TYPE_ARRAY) {
                    concatArray = concatReference;
                    concatVector = arrayElements(heapBase, concatArray);
                    concatLength = vectorLength(heapBase, concatVector);
                }
            }
            sourceIndex = 0;
            while (sourceIndex < concatLength) {
                var concatSourceCell = concatArgumentCell;
                if (concatArray !== 0) {
                    concatSourceCell = heapBase + concatVector + RecordLayout.VECTOR_CELLS +
                        sourceIndex * RecordLayout.VALUE_CELL_BYTES;
                }
                var concatTargetCell = heapBase + resultVector + RecordLayout.VECTOR_CELLS +
                    resultIndex * RecordLayout.VALUE_CELL_BYTES;
                copyValueCell(concatTargetCell, concatSourceCell);
                sourceIndex = sourceIndex + 1;
                resultIndex = resultIndex + 1;
            }
            argumentIndex = argumentIndex + 1;
        }
        initializeArrayHeaderKernel(heapBase, resultArray, resultVector, arrayPrototype,
            vectorLength(heapBase, resultVector));
        setEngineHeapBump(heapBase, state,
                          resultArray + ARRAY_RECORD_BYTES);
        setValueCellReference(targetCell, resultArray);
        return 1;
    }

    function functionConstructorKernel(
            heapBase, state, targetCell, registerAddress, argumentsVector,
            argumentCount, context, stringSupport) {
        if (argumentCount !== 1) return 0;
        var sourceCell = programArgumentCellKernel(heapBase,
            argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        if (valueCellTag(0, sourceCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var source = valueCellReference(0, sourceCell);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var cacheCell = vectorCellAddress(heapBase, stringSupport,
            RuntimeSupportLayout.FUNCTION_PROGRAM_CACHE);
        if (valueCellTag(0, cacheCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var cache = valueCellReference(0, cacheCell);
        if (recordType(heapBase, cache) !== RecordLayout.HEAP_TYPE_OBJECT) return 0;
        var property = lastOwnPropertyEntryKernel(heapBase, cache);
        var program = 0;
        while (property !== 0) {
            if (stringKeysEqualKernel(
                    heapBase, ownPropertyEntryKeyKernel(heapBase, cache, property), source) === 1) {
                var programCell = ownPropertyEntryValueCellKernel(heapBase, cache, property);
                if (valueCellTag(0, programCell) === RecordLayout.VALUE_TAG_REFERENCE) {
                    program = valueCellReference(0, programCell);
                }
                property = 0;
            } else property = previousOwnPropertyEntryKernel(heapBase, cache, property);
        }
        if (program === 0) return 0;
        if (recordType(heapBase, program) !== RecordLayout.HEAP_TYPE_PROGRAM) return 0;
        var functionAllocationBytes = programCallableRecordBytesKernel(
            programFlags(heapBase, program) & PROGRAM_FLAG_STRICT, programSelfBindingName(heapBase, program));
        if (reserveNativeAllocationKernel(
                heapBase, state, functionAllocationBytes) === 0) return 2;
        var callable = engineHeapBump(heapBase, state);
        var allocationEnd = callable + functionAllocationBytes;
        if (allocationEnd > engineHeapLimit(heapBase, state)) return 2;
        var initializedEnd = initializeProgramCallableKernel(
            heapBase, callable, program, context, stringSupport);
        if (initializedEnd !== allocationEnd) return 0;
        setValueCellReference(targetCell, callable);
        setEngineHeapBump(heapBase, state, allocationEnd);
        return 1;
    }

    function stringNumericValueKernel(
            heapBase, string, targetCell, platformServices) {
        if (recordType(heapBase, string) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var length = stringLength(heapBase, string);
        var start = 0;
        var trimming = 1;
        while (trimming === 1) {
            if (start >= length) trimming = 0;
            else {
                var leadingCharacter = stringCharacterCodeUnit(
                    heapBase, string, start) & 65535;
                if (isESWhiteSpaceKernel(leadingCharacter) === 0) {
                    trimming = 0;
                } else start = start + 1;
            }
        }
        var end = length;
        trimming = 1;
        while (trimming === 1) {
            if (end <= start) trimming = 0;
            else {
                var trailingCharacter = stringCharacterCodeUnit(
                    heapBase, string, end - 1) & 65535;
                if (isESWhiteSpaceKernel(trailingCharacter) === 0) {
                    trimming = 0;
                } else end = end - 1;
            }
        }
        length = end - start;
        if (length === 0) {
            setValueCellInt32(targetCell, 0);
            return 1;
        }
        if (specialStringNumericValueKernel(heapBase, string, start, end, targetCell) === 1) return 1;
        var mallocPointer = platformMallocPointer(
            heapBase, platformServices);
        var freePointer = platformFreePointer(heapBase, platformServices);
        var strtodPointer = platformStrtodPointer(
            heapBase, platformServices);
        if (mallocPointer === 0) return 0;
        if (freePointer === 0) return 0;
        if (strtodPointer === 0) return 0;
        var nativeString = callNativeI32(mallocPointer, length + 8);
        if (nativeString === 0) return 0;
        var index = 0;
        var valid = 1;
        while (index < length) {
            var character = stringCharacterCodeUnit(
                heapBase, string, start + index) & 65535;
            if (character > 127) valid = 0;
            storeRaw8(nativeString + index, character);
            index = index + 1;
        }
        storeRaw8(nativeString + length, 0);
        var endSlot = (nativeString + length + 4) & -4;
        storeRaw32(endSlot, 0);
        if (valid === 1) {
            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
                callNativeF64(strtodPointer, nativeString, endSlot));
            if (loadRaw32(endSlot) !== nativeString + length) valid = 0;
        }
        index = callNativeI32(freePointer, nativeString);
        if (valid === 0) return 0;
        store32(targetCell, VALUE_TAG_DOUBLE);
        return 1;
    }

    function infinityWordKernel(heapBase, source, start, end) {
        return stringRangeEquals(heapBase, source, start, end, "Infinity");
    }

    function specialStringNumericValueKernel(heapBase, source, start, end, target) {
        var prefix = start;
        var sign = stringCharacterCodeUnit(heapBase, source, prefix) & 65535;
        if (sign === ASCII_MINUS || sign === ASCII_PLUS) prefix = prefix + 1;
        if (infinityWordKernel(heapBase, source, prefix, end) === 1) {
            var high = IEEE754_EXPONENT_VALUE_MASK << IEEE754_EXPONENT_SHIFT;
            if (sign === ASCII_MINUS) high = high | IEEE754_SIGN_BIT;
            setValueCellDoubleBits(target, 0, high); return 1;
        }
        return hexadecimalStringNumberKernel(heapBase, source, start, end, target);
    }

    /* ES StringNumericLiteral hexadecimal conversion belongs to the VM, not
     * strtod (whose hexadecimal support differs between C libraries). Retain
     * 53 significant bits plus guard/sticky bits and round once, ties-to-even.
     * No native allocation or host conversion is needed, even for long input. */
    function hexadecimalStringNumberKernel(heapBase, source, start, end, target) {
        var prefix = start;
        var first = stringCharacterCodeUnit(heapBase, source, prefix) & 65535;
        if (first === ASCII_MINUS || first === ASCII_PLUS) prefix = prefix + 1;
        if (end - prefix < 2 ||
                (stringCharacterCodeUnit(heapBase, source, prefix) & 65535) !== ASCII_ZERO) return 0;
        var marker = stringCharacterCodeUnit(heapBase, source, prefix + 1) & 65535;
        if (marker !== ASCII_LOWER_X && marker !== ASCII_UPPER_X) return 0;
        if (prefix !== start || prefix + 2 === end) {
            setValueCellDoubleBits(target, 0, IEEE754_QUIET_NAN_HIGH); return 1;
        }
        return powerOfTwoIntegerStringKernel(heapBase, source, prefix + 2, end,
            target, HEX_DIGIT_BITS);
    }

    /* Shared exact integer conversion for radix 2/4/8/16/32. Keep the leading
     * significand and guard/sticky bits, rounding only once at publication. */
    function powerOfTwoIntegerStringKernel(heapBase, source, start, end, target, digitBits) {
        var high = 0, low = 0, significantBits = 0, guard = 0, sticky = 0;
        var cursor = start;
        while (cursor < end) {
            var digit = integerDigitKernel(stringCharacterCodeUnit(heapBase, source, cursor) & 65535);
            if (digit < 0 || digit >= (1 << digitBits)) {
                setValueCellDoubleBits(target, 0, IEEE754_QUIET_NAN_HIGH); return 1;
            }
            var bitIndex = digitBits - 1;
            while (bitIndex >= 0) {
                var bit = (digit >>> bitIndex) & 1;
                if (significantBits !== 0 || bit !== 0) {
                    significantBits = significantBits + 1;
                    if (significantBits <= IEEE754_FRACTION_BITS + 1) {
                        high = (high << 1) | (low >>> (IEEE754_WORD_BITS - 1));
                        low = (low << 1) | bit;
                    } else if (significantBits === IEEE754_FRACTION_BITS + 2) guard = bit;
                    else sticky = sticky | bit;
                }
                bitIndex = bitIndex - 1;
            }
            cursor = cursor + 1;
        }
        if (significantBits < IEEE754_WORD_BITS) {
            setValueCellInt32(target, low); return 1;
        }
        var exponent = significantBits - 1;
        while (significantBits < IEEE754_FRACTION_BITS + 1) {
            high = (high << 1) | (low >>> (IEEE754_WORD_BITS - 1)); low = low << 1;
            significantBits = significantBits + 1;
        }
        if (guard !== 0 && (sticky !== 0 || (low & 1) !== 0)) {
            low = low + 1;
            if (low === 0) high = high + 1;
            if (high === IEEE754_SIGNIFICAND_HIGH_BIT * 2) {
                high = IEEE754_SIGNIFICAND_HIGH_BIT; low = 0; exponent = exponent + 1;
            }
        }
        if (exponent > IEEE754_EXPONENT_BIAS) {
            setValueCellDoubleBits(target, 0, IEEE754_EXPONENT_VALUE_MASK << IEEE754_EXPONENT_SHIFT);
        } else {
            setValueCellDoubleBits(target, low, (high & IEEE754_FRACTION_HIGH_MASK) |
                ((exponent + IEEE754_EXPONENT_BIAS) << IEEE754_EXPONENT_SHIFT));
        }
        return 1;
    }

    function integerDigitKernel(character) {
        if (character >= ASCII_DIGIT_ZERO && character <= ASCII_DIGIT_NINE) return character - ASCII_DIGIT_ZERO;
        if (character >= ASCII_UPPER_A && character <= ASCII_UPPER_Z) return character - ASCII_UPPER_A + DECIMAL_RADIX;
        if (character >= ASCII_LOWER_A && character <= ASCII_LOWER_Z) return character - ASCII_LOWER_A + DECIMAL_RADIX;
        return -1;
    }

    /* The caller has recognized the decimal prefix. libc supplies correctly
     * rounded binary64 conversion, not JavaScript grammar or host VM state. */
    function decimalPrefixNumberKernel(heapBase, source, start, end, negative, target, services) {
        var mallocPointer = platformMallocPointer(heapBase, services);
        var freePointer = platformFreePointer(heapBase, services);
        var strtodPointer = platformStrtodPointer(heapBase, services);
        if (mallocPointer === 0 || freePointer === 0 || strtodPointer === 0) return 0;
        var size = end - start + negative;
        var buffer = callNativeI32(mallocPointer, size + 1);
        if (buffer === 0) return 0;
        if (negative !== 0) storeRaw8(buffer, ASCII_MINUS);
        var index = start;
        while (index < end) {
            storeRaw8(buffer + negative + index - start, stringCharacterCodeUnit(heapBase, source, index) & 65535);
            index = index + 1;
        }
        storeRaw8(buffer + size, 0);
        storeF64(valueCellPayloadAddress(0, target), callNativeF64(strtodPointer, buffer, 0));
        var ignored = callNativeI32(freePointer, buffer);
        store32(target, VALUE_TAG_DOUBLE);
        return 1;
    }

    function uriHexValueKernel(code) {
        if (code >= 48) {
            if (code <= 57) return code - 48;
        }
        if (code >= 65) {
            if (code <= 70) return code - 55;
        }
        if (code >= 97) {
            if (code <= 102) return code - 87;
        }
        return -1;
    }

    function uriComponentSafeKernel(code) {
        if (code >= 48) {
            if (code <= 57) return 1;
        }
        if (code >= 65) {
            if (code <= 90) return 1;
        }
        if (code >= 97) {
            if (code <= 122) return 1;
        }
        if (code === 33) return 1;
        if (code === 39) return 1;
        if (code === 40) return 1;
        if (code === 41) return 1;
        if (code === 42) return 1;
        if (code === 45) return 1;
        if (code === 46) return 1;
        if (code === 95) return 1;
        if (code === 126) return 1;
        return 0;
    }

    function setURIStringCodeUnitKernel(
            heapBase, string, index, code) {
        setStringCharacterByte(heapBase, string, index * 2, code & 255);
        setStringCharacterByte(
            heapBase, string, index * 2 + 1, (code >>> 8) & 255);
        return index + 1;
    }

    function appendURIPercentByteKernel(
            heapBase, string, index, value) {
        index = setURIStringCodeUnitKernel(heapBase, string, index, 37);
        var high = (value >>> 4) & 15;
        var low = value & 15;
        if (high < 10) high = high + 48;
        else high = high + 55;
        if (low < 10) low = low + 48;
        else low = low + 55;
        index = setURIStringCodeUnitKernel(heapBase, string, index, high);
        return setURIStringCodeUnitKernel(heapBase, string, index, low);
    }

    function uriStringIntrinsicKernel(
            heapBase, state, targetCell, registerAddress, argumentsVector,
            argumentCount, intrinsicId) {
        if (argumentCount < 1) return 0;
        var sourceCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        if (valueCellTag(0, sourceCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var source = valueCellReference(0, sourceCell);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var sourceLength = stringLength(heapBase, source);
        var sourceIndex = 0;
        var resultLength = 0;
        if (intrinsicId === NativeIntrinsics.ENCODE_URI_COMPONENT) {
            while (sourceIndex < sourceLength) {
                var measured = stringCharacterCodeUnit(
                    heapBase, source, sourceIndex) & 65535;
                if (uriComponentSafeKernel(measured) === 1) {
                    resultLength = resultLength + 1;
                } else if (measured < 128) {
                    resultLength = resultLength + 3;
                } else if (measured < 2048) {
                    resultLength = resultLength + 6;
                } else if (measured >= 55296) {
                    if (measured <= 56319) {
                        if (sourceIndex + 1 >= sourceLength) return 0;
                        var measuredLow = stringCharacterCodeUnit(
                            heapBase, source, sourceIndex + 1) & 65535;
                        if (measuredLow < 56320) return 0;
                        if (measuredLow > 57343) return 0;
                        resultLength = resultLength + 12;
                        sourceIndex = sourceIndex + 1;
                    } else if (measured <= 57343) return 0;
                    else resultLength = resultLength + 9;
                } else resultLength = resultLength + 9;
                sourceIndex = sourceIndex + 1;
            }
        } else {
            while (sourceIndex < sourceLength) {
                var consumed = 1;
                var escaped = stringCharacterCodeUnit(
                    heapBase, source, sourceIndex) & 65535;
                if (escaped === 37) {
                    if (sourceIndex + 5 < sourceLength) {
                        var unicodeMarker = stringCharacterCodeUnit(
                            heapBase, source, sourceIndex + 1) & 65535;
                        var unicodeEscape = 0;
                        if (unicodeMarker === 117) unicodeEscape = 1;
                        else if (unicodeMarker === 85) unicodeEscape = 1;
                        if (unicodeEscape === 1) {
                            var unicodeDigitsValid = 1;
                            var unicodeDigitIndex = 0;
                            while (unicodeDigitIndex < 4) {
                                if (uriHexValueKernel(
                                        stringCharacterCodeUnit(
                                            heapBase, source,
                                            sourceIndex + 2 +
                                            unicodeDigitIndex) & 65535) < 0) {
                                    unicodeDigitsValid = 0;
                                }
                                unicodeDigitIndex = unicodeDigitIndex + 1;
                            }
                            if (unicodeDigitsValid === 1) consumed = 6;
                        }
                    }
                    if (consumed === 1) {
                        if (sourceIndex + 2 < sourceLength) {
                            var measuredFirstHex = uriHexValueKernel(
                                stringCharacterCodeUnit(
                                    heapBase, source,
                                    sourceIndex + 1) & 65535);
                            var measuredSecondHex = uriHexValueKernel(
                                stringCharacterCodeUnit(
                                    heapBase, source,
                                    sourceIndex + 2) & 65535);
                            if (measuredFirstHex >= 0) {
                                if (measuredSecondHex >= 0) consumed = 3;
                            }
                        }
                    }
                }
                resultLength = resultLength + 1;
                sourceIndex = sourceIndex + consumed;
            }
        }
        var resultBytes = (STRING_CHARS + resultLength * 2 + 7) & -8;
        if (reserveNativeAllocationKernel(
                heapBase, state, resultBytes) === 0) return 2;
        var result = engineHeapBump(heapBase, state);
        if (result + resultBytes > engineHeapLimit(heapBase, state)) return 2;
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, resultBytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setStringLength(heapBase, result, resultLength);
        sourceIndex = 0;
        var resultIndex = 0;
        while (sourceIndex < sourceLength) {
            var code = stringCharacterCodeUnit(
                heapBase, source, sourceIndex) & 65535;
            if (intrinsicId === NativeIntrinsics.ENCODE_URI_COMPONENT) {
                if (uriComponentSafeKernel(code) === 1) {
                    resultIndex = setURIStringCodeUnitKernel(
                        heapBase, result, resultIndex, code);
                } else {
                    var codePoint = code;
                    if (code >= 55296) {
                        if (code <= 56319) {
                            var lowSurrogate = stringCharacterCodeUnit(
                                heapBase, source, sourceIndex + 1) & 65535;
                            codePoint = 65536 + ((code - 55296) << 10) +
                                lowSurrogate - 56320;
                            sourceIndex = sourceIndex + 1;
                        }
                    }
                    if (codePoint < 128) {
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex, codePoint);
                    } else if (codePoint < 2048) {
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            192 | (codePoint >>> 6));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | (codePoint & 63));
                    } else if (codePoint < 65536) {
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            224 | (codePoint >>> 12));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | ((codePoint >>> 6) & 63));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | (codePoint & 63));
                    } else {
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            240 | (codePoint >>> 18));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | ((codePoint >>> 12) & 63));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | ((codePoint >>> 6) & 63));
                        resultIndex = appendURIPercentByteKernel(
                            heapBase, result, resultIndex,
                            128 | (codePoint & 63));
                    }
                }
            } else {
                var unescaped = code;
                var escapeLength = 1;
                if (code === 37) {
                    if (sourceIndex + 5 < sourceLength) {
                        var marker = stringCharacterCodeUnit(
                            heapBase, source, sourceIndex + 1) & 65535;
                        if (marker === 117) escapeLength = 6;
                        else if (marker === 85) escapeLength = 6;
                    }
                    if (escapeLength === 6) {
                        unescaped = 0;
                        var hexIndex = 0;
                        while (hexIndex < 4) {
                            var hexValue = uriHexValueKernel(
                                stringCharacterCodeUnit(heapBase, source,
                                    sourceIndex + 2 + hexIndex) & 65535);
                            if (hexValue < 0) escapeLength = 1;
                            else unescaped = (unescaped << 4) | hexValue;
                            hexIndex = hexIndex + 1;
                        }
                        if (escapeLength === 1) unescaped = code;
                    } else if (sourceIndex + 2 < sourceLength) {
                        var firstHex = uriHexValueKernel(
                            stringCharacterCodeUnit(
                                heapBase, source, sourceIndex + 1) & 65535);
                        var secondHex = uriHexValueKernel(
                            stringCharacterCodeUnit(
                                heapBase, source, sourceIndex + 2) & 65535);
                        if (firstHex >= 0) {
                            if (secondHex >= 0) {
                                unescaped = (firstHex << 4) | secondHex;
                                escapeLength = 3;
                            }
                        }
                    }
                }
                resultIndex = setURIStringCodeUnitKernel(
                    heapBase, result, resultIndex, unescaped);
                sourceIndex = sourceIndex + escapeLength - 1;
            }
            sourceIndex = sourceIndex + 1;
        }
        initializeUnhashedStringKernel(heapBase, result);
        setEngineHeapBump(heapBase, state, result + resultBytes);
        setValueCellReference(targetCell, result);
        return 1;
    }

    /* ES5.1 URI reserved characters: ; / ? : @ & = + $ , #.
     * decodeURI preserves the original escape spelling for these characters;
     * decodeURIComponent decodes them like every other byte. */
    function uriReservedKernel(code) {
        if (code === 59) return 1;
        if (code === 47) return 1;
        if (code === 63) return 1;
        if (code === 58) return 1;
        if (code === 64) return 1;
        if (code === 38) return 1;
        if (code === 61) return 1;
        if (code === 43) return 1;
        if (code === 36) return 1;
        if (code === 44) return 1;
        if (code === 35) return 1;
        return 0;
    }

    function uriEscapedByteKernel(heapBase, source, index, length) {
        if (index + 2 >= length) return -1;
        if ((stringCharacterCodeUnit(heapBase, source, index) & 65535) !==
                URI_PERCENT) {
            return -1;
        }
        var high = uriHexValueKernel(
            stringCharacterCodeUnit(heapBase, source, index + 1) & 65535);
        var low = uriHexValueKernel(
            stringCharacterCodeUnit(heapBase, source, index + 2) & 65535);
        if (high < 0) return -1;
        if (low < 0) return -1;
        return (high << 4) | low;
    }

    /* Return a Unicode scalar, or -1 for malformed/non-minimal UTF-8.
     * Escaped continuation bytes must remain escaped, never raw characters. */
    function uriDecodedCodePointKernel(heapBase, source, index, length) {
        var first = uriEscapedByteKernel(heapBase, source, index, length);
        if (first < 0) return -1;
        if (first < 128) return first;
        var count = 0;
        var minimum = 0;
        var code = 0;
        if (first >= 194) {
            if (first <= 223) {
                count = 2;
                minimum = 128;
                code = first & 31;
            } else if (first <= 239) {
                count = 3;
                minimum = 2048;
                code = first & 15;
            } else if (first <= 244) {
                count = 4;
                minimum = 65536;
                code = first & 7;
            }
        }
        if (count === 0) return -1;
        var byteIndex = 1;
        while (byteIndex < count) {
            var next = uriEscapedByteKernel(
                heapBase, source, index + byteIndex * 3, length);
            if (next < 128) return -1;
            if (next > 191) return -1;
            code = (code << 6) | (next & 63);
            byteIndex = byteIndex + 1;
        }
        if (code < minimum) return -1;
        if (code > 1114111) return -1;
        if (code >= 55296) {
            if (code <= 57343) return -1;
        }
        return code;
    }

    function decodeURIIntrinsicKernel(heapBase, state, targetCell,
            registerAddress, argumentsVector, argumentCount, component) {
        if (argumentCount < 1) return 0;
        var sourceCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        if (valueCellTag(0, sourceCell) !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var source = valueCellReference(0, sourceCell);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var length = stringLength(heapBase, source);
        var sourceIndex = 0;
        var resultLength = 0;
        /* Validate and measure before allocating: failed input must never
         * leave a partially published string record in the heap. */
        while (sourceIndex < length) {
            var code = stringCharacterCodeUnit(
                heapBase, source, sourceIndex) & 65535;
            var consumed = 1;
            var produced = 1;
            if (code === URI_PERCENT) {
                code = uriDecodedCodePointKernel(
                    heapBase, source, sourceIndex, length);
                if (code < 0) return URI_DECODE_MALFORMED;
                consumed = 3;
                if (code >= 128) consumed = 6;
                if (code >= 2048) consumed = 9;
                if (code >= 65536) {
                    consumed = 12;
                    produced = 2;
                }
                if (component === 0) {
                    if (uriReservedKernel(code) === 1) produced = 3;
                }
            }
            sourceIndex = sourceIndex + consumed;
            resultLength = resultLength + produced;
        }
        var bytes = (STRING_CHARS + resultLength * 2 + 7) & -8;
        if (reserveNativeAllocationKernel(heapBase, state, bytes) === 0) return 2;
        var result = engineHeapBump(heapBase, state);
        setRecordType(heapBase, result, RecordLayout.HEAP_TYPE_STRING);
        setRecordSize(heapBase, result, bytes);
        setRecordMark(heapBase, result, 0);
        setRecordFlags(heapBase, result, 0);
        setStringLength(heapBase, result, resultLength);
        sourceIndex = 0;
        var resultIndex = 0;
        while (sourceIndex < length) {
            code = stringCharacterCodeUnit(
                heapBase, source, sourceIndex) & 65535;
            consumed = 1;
            if (code === URI_PERCENT) {
                code = uriDecodedCodePointKernel(
                    heapBase, source, sourceIndex, length);
                consumed = 3;
                if (code >= 128) consumed = 6;
                if (code >= 2048) consumed = 9;
                if (code >= 65536) consumed = 12;
                if (component === 0) {
                    if (uriReservedKernel(code) === 1) {
                        resultIndex = setURIStringCodeUnitKernel(
                            heapBase, result, resultIndex, URI_PERCENT);
                        resultIndex = setURIStringCodeUnitKernel(heapBase,
                            result, resultIndex, stringCharacterCodeUnit(
                                heapBase, source, sourceIndex + 1) & 65535);
                        code = stringCharacterCodeUnit(
                            heapBase, source, sourceIndex + 2) & 65535;
                    }
                }
            }
            if (code >= 65536) {
                code = code - 65536;
                resultIndex = setURIStringCodeUnitKernel(heapBase, result,
                    resultIndex, 55296 + (code >> 10));
                code = 56320 + (code & 1023);
            }
            resultIndex = setURIStringCodeUnitKernel(
                heapBase, result, resultIndex, code);
            sourceIndex = sourceIndex + consumed;
        }
        initializeUnhashedStringKernel(heapBase, result);
        setEngineHeapBump(heapBase, state, result + bytes);
        setValueCellReference(targetCell, result);
        return 1;
    }

    function isESWhiteSpaceKernel(character) {
        if (character >= 9) {
            if (character <= 13) return 1;
        }
        if (character === 32) return 1;
        if (character === 160) return 1;
        if (character === 5760) return 1;
        if (character === 6158) return 1;
        if (character >= 8192) {
            if (character <= 8202) return 1;
        }
        if (character === 8232) return 1;
        if (character === 8233) return 1;
        if (character === 8239) return 1;
        if (character === 8287) return 1;
        if (character === 12288) return 1;
        if (character === 65279) return 1;
        return 0;
    }

    function copyStringToNativeASCIIBufferKernel(
            heapBase, source, destination) {
        var length = stringLength(heapBase, source);
        var index = 0;
        while (index < length) {
            var character = stringCharacterCodeUnit(
                heapBase, source, index) & 65535;
            if (character > 127) return 0;
            storeRaw8(destination + index, character);
            index = index + 1;
        }
        storeRaw8(destination + length, 0);
        return 1;
    }

    function convertValueToNumberKernel(
            heapBase, targetCell, sourceCell, platformServices,
            stringSupport) {
        var sourceTag = valueCellTag(0, sourceCell);
        if (sourceTag === VALUE_TAG_INT32) {
            copyValueCell(targetCell, sourceCell);
            return 1;
        }
        if (sourceTag === VALUE_TAG_DOUBLE) {
            copyValueCell(targetCell, sourceCell);
            return 1;
        }
        if (sourceTag === VALUE_TAG_NULL) {
            setValueCellInt32(targetCell, 0);
            return 1;
        }
        if (sourceTag === VALUE_TAG_FALSE) {
            setValueCellInt32(targetCell, 0);
            return 1;
        }
        if (sourceTag === VALUE_TAG_TRUE) {
            setValueCellInt32(targetCell, 1);
            return 1;
        }
        if (sourceTag === VALUE_TAG_UNDEFINED) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        if (sourceTag !== RecordLayout.VALUE_TAG_REFERENCE) return 0;
        var source = valueCellReference(0, sourceCell);
        if (stringSupport !== 0) {
            var dateValueCell = dateNumericValueCellKernel(
                heapBase, source, stringSupport);
            if (dateValueCell !== 0) {
                copyValueCell(targetCell, dateValueCell);
                return 1;
            }
            if (objectUsesDefaultPrimitiveConversionKernel(
                    heapBase, source, stringSupport) === 1) {
                /* The guarded default ToPrimitive result is the canonical
                 * non-numeric "[object Object]" string. */
                setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
                return 1;
            }
        }
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var length = stringLength(heapBase, source);
        var start = 0;
        var scanningLeadingWhitespace = 1;
        while (scanningLeadingWhitespace === 1) {
            if (start >= length) scanningLeadingWhitespace = 0;
            else {
                var leading = stringCharacterCodeUnit(
                    heapBase, source, start) & 65535;
                if (isESWhiteSpaceKernel(leading) === 0) {
                    scanningLeadingWhitespace = 0;
                } else start = start + 1;
            }
        }
        var end = length;
        var scanningTrailingWhitespace = 1;
        while (scanningTrailingWhitespace === 1) {
            if (end <= start) scanningTrailingWhitespace = 0;
            else {
                var trailing = stringCharacterCodeUnit(
                    heapBase, source, end - 1) & 65535;
                if (isESWhiteSpaceKernel(trailing) === 0) {
                    scanningTrailingWhitespace = 0;
                } else end = end - 1;
            }
        }
        if (start === end) {
            setValueCellInt32(targetCell, 0);
            return 1;
        }
        if (specialStringNumericValueKernel(heapBase, source, start, end, targetCell) === 1) return 1;
        var mallocPointer = platformMallocPointer(
            heapBase, platformServices);
        var freePointer = platformFreePointer(heapBase, platformServices);
        var strtodPointer = platformStrtodPointer(heapBase, platformServices);
        if (mallocPointer === 0) return 0;
        if (freePointer === 0) return 0;
        if (strtodPointer === 0) return 0;
        var numericLength = end - start;
        var nativeBuffer = callNativeI32(
            mallocPointer, numericLength + 8);
        if (nativeBuffer === 0) return 0;
        var nativeIndex = 0;
        var valid = 1;
        while (nativeIndex < numericLength) {
            var code = stringCharacterCodeUnit(
                heapBase, source, start + nativeIndex) & 65535;
            if (code > 127) valid = 0;
            storeRaw8(nativeBuffer + nativeIndex, code);
            nativeIndex = nativeIndex + 1;
        }
        storeRaw8(nativeBuffer + numericLength, 0);
        var endSlot = (nativeBuffer + numericLength + 4) & -4;
        storeRaw32(endSlot, 0);
        if (valid === 1) {
            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
                callNativeF64(strtodPointer, nativeBuffer, endSlot));
            if (loadRaw32(endSlot) !== nativeBuffer + numericLength) {
                valid = 0;
            }
        }
        nativeIndex = callNativeI32(freePointer, nativeBuffer);
        if (valid === 0) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
        } else {
            store32(targetCell, VALUE_TAG_DOUBLE);
        }
        return 1;
    }

    function objectUsesDefaultPrimitiveConversionKernel(
            heapBase, object, stringSupport) {
        if (recordType(heapBase, object) !== RecordLayout.HEAP_TYPE_OBJECT) return 0;
        var valueOfKey = valueCellReference(0, vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.VALUE_OF_KEY));
        var toStringKey = valueCellReference(0, vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.TO_STRING_KEY));
        var foundValueOf = 0;
        var foundToString = 0;
        var current = object;
        while (current !== 0) {
            var currentType = recordType(heapBase, current);
            if (currentType < RecordLayout.HEAP_TYPE_OBJECT) return 0;
            if (currentType > RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
            var property = lastOwnPropertyEntryKernel(heapBase, current);
            while (property !== 0) {
                var key = ownPropertyEntryKeyKernel(heapBase, current, property);
                var matchesValueOf = stringKeysEqualKernel(
                    heapBase, key, valueOfKey);
                var matchesToString = stringKeysEqualKernel(
                    heapBase, key, toStringKey);
                if (matchesValueOf === 1) {
                    if (foundValueOf === 0) {
                        if ((ownPropertyEntryAttributesKernel(heapBase, current,
                                property) & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return 0;
                        var valueOfCell = ownPropertyEntryValueCellKernel(heapBase, current, property);
                        if (valueCellTag(0, valueOfCell) !==
                                RecordLayout.VALUE_TAG_REFERENCE) return 0;
                        var valueOfFunction = valueCellReference(
                            0, valueOfCell);
                        if (recordType(heapBase, valueOfFunction) !==
                                RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return 0;
                        if (nativeFunctionMetadata(
                                heapBase, valueOfFunction) !==
                                NativeIntrinsics.OBJECT_VALUE_OF) return 0;
                        foundValueOf = 1;
                    }
                }
                if (matchesToString === 1) {
                    if (foundToString === 0) {
                        if ((ownPropertyEntryAttributesKernel(heapBase, current,
                                property) & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return 0;
                        var toStringCell = ownPropertyEntryValueCellKernel(heapBase, current, property);
                        if (valueCellTag(0, toStringCell) !==
                                RecordLayout.VALUE_TAG_REFERENCE) return 0;
                        var toStringFunction = valueCellReference(
                            0, toStringCell);
                        if (recordType(heapBase, toStringFunction) !==
                                RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return 0;
                        if (nativeFunctionMetadata(
                                heapBase, toStringFunction) !==
                                NativeIntrinsics.OBJECT_TO_STRING) return 0;
                        foundToString = 1;
                    }
                }
                property = previousOwnPropertyEntryKernel(heapBase, current, property);
            }
            current = objectPrototype(heapBase, current);
        }
        if (foundValueOf !== 1) return 0;
        if (foundToString !== 1) return 0;
        return 1;
    }

    function scanDecimalDigitsKernel(heapBase, source, cursor, length) {
        while (cursor < length && isASCIIDecimalDigitKernel(
                stringCharacterCodeUnit(heapBase, source, cursor) & 65535) === 1) {
            cursor = cursor + 1;
        }
        return cursor;
    }

    function isASCIIDecimalDigitKernel(code) {
        if (code < ASCII_ZERO || code >= ASCII_ZERO + DECIMAL_RADIX) return 0;
        return 1;
    }

    function parseFloatIntrinsicKernel(
            heapBase, targetCell, registerAddress, argumentsVector,
            argumentCount, platformServices) {
        if (argumentCount === 0) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        var sourceCell = programArgumentCellKernel(
            heapBase, argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        var sourceTag = valueCellTag(0, sourceCell);
        if (sourceTag !== RecordLayout.VALUE_TAG_REFERENCE) {
            /* parseFloat first converts to a string, not to a number.
             * Boolean/null/undefined strings have no decimal prefix. Numeric
             * input round-trips, except that String(-0) is the string "0". */
            if (sourceTag === VALUE_TAG_INT32) {
                copyValueCell(targetCell, sourceCell);
            } else if (sourceTag === VALUE_TAG_DOUBLE) {
                if (isNegativeZeroCellKernel(sourceCell) === 1) {
                    setValueCellInt32(targetCell, 0);
                } else copyValueCell(targetCell, sourceCell);
            } else setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        var source = valueCellReference(0, sourceCell);
        if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        var length = stringLength(heapBase, source);
        var start = 0;
        while (start < length && isESWhiteSpaceKernel(
                stringCharacterCodeUnit(heapBase, source, start) & 65535) === 1) {
            start = start + 1;
        }
        var cursor = start;
        var character = -1;
        if (cursor < length) {
            character = stringCharacterCodeUnit(heapBase, source, cursor) & 65535;
            if (character === 43 || character === ASCII_MINUS) cursor = cursor + 1;
        }
        /* Only the exact, case-sensitive Infinity word is accepted. libc's
         * strtod also recognizes inf/nan and hexadecimal floats, which are
         * not part of parseFloat's decimal-prefix grammar. The optional sign
         * was consumed above; the exact word check is shared with ToNumber. */
        var infinity = 0;
        if (length - cursor >= 8) infinity = infinityWordKernel(heapBase, source, cursor, cursor + 8);
        if (infinity === 1) {
            var infinityHigh = IEEE754_EXPONENT_VALUE_MASK << IEEE754_EXPONENT_SHIFT;
            if ((stringCharacterCodeUnit(heapBase, source, start) & 65535) === ASCII_MINUS) {
                infinityHigh = infinityHigh | IEEE754_SIGN_BIT;
            }
            setValueCellDoubleBits(targetCell, 0, infinityHigh); return 1;
        }
        else {
            var digitStart = cursor;
            cursor = scanDecimalDigitsKernel(heapBase, source, cursor, length);
            var digits = cursor - digitStart;
            if (cursor < length &&
                (stringCharacterCodeUnit(heapBase, source, cursor) & 65535) === 46) {
                cursor = cursor + 1;
                digitStart = cursor;
                cursor = scanDecimalDigitsKernel(heapBase, source, cursor, length);
                digits = digits + cursor - digitStart;
            }
            if (digits === 0) {
                setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
                return 1;
            }
            if (cursor < length) {
                character = stringCharacterCodeUnit(heapBase, source, cursor) & 65535;
                if (character === 69 || character === 101) {
                    var exponentStart = cursor;
                    cursor = cursor + 1;
                    if (cursor < length) {
                        character = stringCharacterCodeUnit(heapBase, source, cursor) & 65535;
                        if (character === 43 || character === ASCII_MINUS) cursor = cursor + 1;
                    }
                    var exponentDigits = cursor;
                    cursor = scanDecimalDigitsKernel(heapBase, source, cursor, length);
                    if (cursor === exponentDigits) cursor = exponentStart;
                }
            }
        }
        var prefixLength = cursor - start;
        var mallocPointer = platformMallocPointer(
            heapBase, platformServices);
        var freePointer = platformFreePointer(heapBase, platformServices);
        var strtodPointer = platformStrtodPointer(heapBase, platformServices);
        if (mallocPointer === 0) return 0;
        if (freePointer === 0) return 0;
        if (strtodPointer === 0) return 0;
        var nativeBuffer = callNativeI32(mallocPointer, prefixLength + 1);
        if (nativeBuffer === 0) return 0;
        var index = 0;
        while (index < prefixLength) {
            storeRaw8(nativeBuffer + index,
                stringCharacterCodeUnit(heapBase, source, start + index) & 65535);
            index = index + 1;
        }
        storeRaw8(nativeBuffer + prefixLength, 0);
        storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
            callNativeF64(strtodPointer, nativeBuffer, 0));
        length = callNativeI32(freePointer, nativeBuffer);
        store32(targetCell, VALUE_TAG_DOUBLE);
        return 1;
    }

    function isNaNIntrinsicKernel(
            heapBase, targetCell, registerAddress, argumentsVector,
            argumentCount, platformServices) {
        var convertedCell = targetCell;
        if (argumentCount === 0) {
            setValueCellUndefined(convertedCell);
        } else {
            var sourceCell = programArgumentCellKernel(
                heapBase, argumentsVector, registerAddress, 0);
            if (sourceCell === 0) return 0;
            if (convertValueToNumberKernel(
                    heapBase, convertedCell, sourceCell,
                    platformServices, 0) === 0) return 0;
        }
        if (valueCellTag(0, convertedCell) === VALUE_TAG_UNDEFINED) {
            setValueCellTrue(targetCell);
            return 1;
        }
        if (valueCellTag(0, convertedCell) === VALUE_TAG_INT32) {
            setValueCellFalse(targetCell);
            return 1;
        }
        if (valueCellTag(0, convertedCell) !== VALUE_TAG_DOUBLE) return 0;
        var high = load32(convertedCell + RecordLayout.VALUE_CELL_HIGH);
        var low = load32(convertedCell + RecordLayout.VALUE_CELL_LOW);
        var absoluteHigh = high & 2147483647;
        var nan = 0;
        if ((absoluteHigh & IEEE754_EXPONENT_MASK) ===
                IEEE754_EXPONENT_MASK) {
            if ((absoluteHigh & IEEE754_FRACTION_HIGH_MASK) !== 0) nan = 1;
            else if (low !== 0) nan = 1;
        }
        if (nan === 1) setValueCellTrue(targetCell);
        else setValueCellFalse(targetCell);
        return 1;
    }

    /* Complete parseInt without leaving the guest for the ordinary string and
     * signed-int32 case.  Accumulating the magnitude as a negative integer
     * makes -2147483648 representable and lets every overflow be detected
     * before i386 arithmetic wraps.  Larger exact results retain the semantic
     * fallback until the native number parser has binary64 accumulation. */
    function parseIntIntrinsicKernel(heapBase, state, targetCell,
                                     registerAddress, argumentsVector,
                                     argumentCount, platformServices) {
        if (argumentCount === 0) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        var sourceCell = programArgumentCellKernel(heapBase,
            argumentsVector, registerAddress, 0);
        if (sourceCell === 0) return 0;
        var sourceTag = valueCellTag(0, sourceCell);

        var radix = 0;
        if (argumentCount > 1) {
            var radixCell = programArgumentCellKernel(heapBase,
                argumentsVector, registerAddress, 1);
            if (radixCell === 0) return 0;
            var radixTag = valueCellTag(0, radixCell);
            if (radixTag === VALUE_TAG_INT32) {
                radix = valueCellInt32(0, radixCell);
            } else if (radixTag === VALUE_TAG_UNDEFINED) {
                radix = 0;
            } else if (radixTag === VALUE_TAG_NULL) {
                radix = 0;
            } else if (radixTag === VALUE_TAG_FALSE) {
                radix = 0;
            } else if (radixTag === VALUE_TAG_TRUE) {
                radix = 1;
            } else if (radixTag === VALUE_TAG_DOUBLE) {
                radix = toInt32F64(loadF64(radixCell + RecordLayout.VALUE_CELL_LOW));
            } else return 0;
        }

        var source = 0;
        if (sourceTag === RecordLayout.VALUE_TAG_REFERENCE) {
            source = valueCellReference(0, sourceCell);
            if (recordType(heapBase, source) !== RecordLayout.HEAP_TYPE_STRING) return 0;
        } else if (sourceTag === VALUE_TAG_INT32 || sourceTag === VALUE_TAG_DOUBLE) {
            /* Decimal integer inputs already have their exact string-parse
             * result. Other numeric inputs must use ToString first (not a
             * truncation: parseInt(1e21) is 1). */
            if (sourceTag === VALUE_TAG_INT32) {
                if (radix === 0 || radix === 10) {
                    copyValueCell(targetCell, sourceCell);
                    return 1;
                }
            }
            var stringCell = engineScratchRightAddress(heapBase, state);
            if (numberCellToStringKernel(heapBase, state, stringCell,
                    sourceCell, sourceTag, platformServices) !== 1) return 0;
            source = valueCellReference(0, stringCell);
        } else {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        var length = stringLength(heapBase, source);
        var index = 0;
        var scanningWhitespace = 1;
        while (scanningWhitespace === 1) {
            if (index >= length) scanningWhitespace = 0;
            else {
                var leading = stringCharacterCodeUnit(
                    heapBase, source, index) & 65535;
                if (isESWhiteSpaceKernel(leading) === 0) {
                    scanningWhitespace = 0;
                } else index = index + 1;
            }
        }
        var negative = 0;
        if (index < length) {
            var sign = stringCharacterCodeUnit(
                heapBase, source, index) & 65535;
            if (sign === 43) index = index + 1;
            else if (sign === 45) {
                negative = 1;
                index = index + 1;
            }
        }

        var allowPrefix = 0;
        if (radix === 0) {
            radix = 10;
            allowPrefix = 1;
        } else if (radix === 16) allowPrefix = 1;
        else if (radix < 2) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        } else if (radix > 36) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        if (allowPrefix === 1) {
            if (index + 1 < length) {
                if ((stringCharacterCodeUnit(heapBase, source, index) &
                     65535) === 48) {
                    var prefix = stringCharacterCodeUnit(
                        heapBase, source, index + 1) & 65535;
                    if (prefix === 120) {
                        radix = 16;
                        index = index + 2;
                    } else if (prefix === 88) {
                        radix = 16;
                        index = index + 2;
                    }
                }
            }
        }

        var firstDigit = index;
        var limit = -2147483647;
        if (negative === 1) limit = MINIMUM_INT32;
        var multiplyLimit = divideI32(limit, radix);
        var result = 0;
        var wideResult = 0;
        var digits = 0;
        var scanningDigits = 1;
        while (scanningDigits === 1) {
            if (index >= length) scanningDigits = 0;
            else {
                var character = stringCharacterCodeUnit(
                    heapBase, source, index) & 65535;
                var digit = -1;
                if (character >= ASCII_DIGIT_ZERO) {
                    if (character <= ASCII_DIGIT_NINE) {
                        digit = character - ASCII_DIGIT_ZERO;
                    }
                }
                if (digit < 0) {
                    if (character >= ASCII_UPPER_A) {
                        if (character <= ASCII_UPPER_Z) {
                            digit = character - ASCII_UPPER_A + 10;
                        }
                    }
                }
                if (digit < 0) {
                    if (character >= ASCII_LOWER_A) {
                        if (character <= ASCII_LOWER_Z) {
                            digit = character - ASCII_LOWER_A + 10;
                        }
                    }
                }
                if (digit < 0) scanningDigits = 0;
                else if (digit >= radix) scanningDigits = 0;
                else {
                    if (wideResult === 0) {
                        if (result < multiplyLimit) wideResult = 1;
                        else if (result * radix < limit + digit) wideResult = 1;
                        if (wideResult !== 0) {
                            setEngineScratchLeft(heapBase, state, result);
                            setValueCellDoubleBits(targetCell, 0, 0);
                            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
                                loadI32F64(engineScratchLeftAddress(heapBase, state)));
                        }
                    }
                    if (wideResult !== 0) {
                        setEngineScratchLeft(heapBase, state, radix);
                        setEngineScratchRight(heapBase, state, digit);
                        storeF64(targetCell + RecordLayout.VALUE_CELL_LOW, subtractF64(
                            multiplyF64(loadF64(targetCell + RecordLayout.VALUE_CELL_LOW),
                                loadI32F64(engineScratchLeftAddress(heapBase, state))),
                            loadI32F64(engineScratchRightAddress(heapBase, state))));
                    } else result = result * radix - digit;
                    digits = digits + 1;
                    index = index + 1;
                }
            }
        }
        if (digits === 0) {
            setValueCellDoubleBits(targetCell, 0, IEEE754_QUIET_NAN_HIGH);
            return 1;
        }
        if (wideResult !== 0) {
            if (radix === DECIMAL_RADIX) {
                return decimalPrefixNumberKernel(heapBase, source, firstDigit, index,
                    negative, targetCell, platformServices);
            }
            var digitBits = 0;
            if (radix === 2) digitBits = 1;
            else if (radix === 4) digitBits = 2;
            else if (radix === 8) digitBits = 3;
            else if (radix === 16) digitBits = 4;
            else if (radix === 32) digitBits = 5;
            if (digitBits !== 0) {
                var converted = powerOfTwoIntegerStringKernel(heapBase, source,
                    firstDigit, index, targetCell, digitBits);
                if (negative !== 0) store32(targetCell + RecordLayout.VALUE_CELL_HIGH,
                    valueCellDoubleHigh(0, targetCell) | IEEE754_SIGN_BIT);
                return converted;
            }
            if (negative === 0) {
                setEngineScratchLeft(heapBase, state, 0);
                storeF64(targetCell + RecordLayout.VALUE_CELL_LOW, subtractF64(
                    loadI32F64(engineScratchLeftAddress(heapBase, state)),
                    loadF64(targetCell + RecordLayout.VALUE_CELL_LOW)));
            }
        } else if (negative === 1) {
            if (result === 0) {
                setValueCellDoubleBits(targetCell, 0, IEEE754_SIGN_BIT);
            } else setValueCellInt32(targetCell, result);
        } else if (result === MINIMUM_INT32) {
            setEngineScratchLeft(heapBase, state, result);
            setEngineScratchRight(heapBase, state, 0);
            setValueCellDoubleBits(targetCell, 0, 0);
            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW, subtractF64(
                loadI32F64(engineScratchRightAddress(heapBase, state)),
                loadI32F64(engineScratchLeftAddress(heapBase, state))));
        } else setValueCellInt32(targetCell, 0 - result);
        return 1;
    }

    /* Property keys are strings even when bracket syntax supplies an integer.
     * Match the canonical decimal spelling in place so indexed access on an
     * ordinary object does not allocate a temporary string or leave the guest
     * engine. */
    function numericStringKeyMatchesKernel(heapBase, key, number, length) {
        if (stringLength(heapBase, key) !== length) return 0;
        var firstDigit = 0;
        if (number < 0) {
            if (stringCharacterCodeUnit(heapBase, key, 0) !== ASCII_MINUS) return 0;
            firstDigit = 1;
        } else number = -number;
        var character = length - 1;
        while (character >= firstDigit) {
            if (stringCharacterCodeUnit(heapBase, key, character) !==
                    ASCII_ZERO - (number % DECIMAL_RADIX)) return 0;
            number = divideI32(number, DECIMAL_RADIX);
            character = character - 1;
        }
        if (number === 0) return 1;
        return 0;
    }

    /* Numeric keys use the same canonical decimal text/hash as string keys,
     * without allocating a temporary string for a successful lookup. Packed
     * objects share their ordinary hash index; legacy owners keep their list. */
    function numericOwnPropertyEntryKernel(heapBase, state, object, number,
                                           length, hash) {
        if (recordType(heapBase, object) === RecordLayout.HEAP_TYPE_OBJECT) {
            var index = prepareObjectPropertyIndexKernel(heapBase, state, object);
            if (index !== 0) {
                var capacity = propertyIndexCapacity(heapBase, index);
                var bucket = hash & (capacity - 1);
                var probes = 0;
                var storage = propertyIndexHead(heapBase, index);
                while (probes < capacity) {
                    var entry = propertyIndexSlot(heapBase, index, bucket);
                    if (entry === 0) return 0;
                    var indexedKey = propertyStorageKeyAt(heapBase, storage, entry - 1);
                    if (stringKeyHashKernel(heapBase, indexedKey) === hash &&
                            numericStringKeyMatchesKernel(heapBase, indexedKey,
                                number, length) === 1) return entry;
                    bucket = (bucket + 1) & (capacity - 1);
                    probes = probes + 1;
                }
            }
        }
        var property = lastOwnPropertyEntryKernel(heapBase, object);
        while (property !== 0) {
            var linkedKey = ownPropertyEntryKeyKernel(heapBase, object, property);
            if (stringKeyHashKernel(heapBase, linkedKey) === hash &&
                    numericStringKeyMatchesKernel(heapBase, linkedKey,
                        number, length) === 1) return property;
            property = previousOwnPropertyEntryKernel(heapBase, object, property);
        }
        return 0;
    }

    function numericPropertyCanCreateKernel(heapBase, state, object, index, digits, hash) {
        if (objectIsExtensibleKernel(heapBase, object) === 0) return 0;
        var ancestorObject = objectPrototypeReferenceKernel(heapBase, object);
        var ancestorType = 0;
        while (ancestorObject !== 0) {
            ancestorType = recordType(heapBase, ancestorObject);
            if (ancestorType !== RecordLayout.HEAP_TYPE_OBJECT && ancestorType !== RecordLayout.HEAP_TYPE_NATIVE_FUNCTION &&
                ancestorType !== RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
            var entry = numericOwnPropertyEntryKernel(heapBase, state, ancestorObject, index, digits, hash);
            if (entry !== 0) {
                var attributes = ownPropertyEntryAttributesKernel(heapBase, ancestorObject, entry);
                if ((attributes & (RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR | PROPERTY_ATTRIBUTE_WRITABLE)) !==
                    PROPERTY_ATTRIBUTE_WRITABLE) return 0;
                return 1;
            }
            ancestorObject = objectPrototypeReferenceKernel(heapBase, ancestorObject);
        }
        return 1;
    }

    function numericPropertyAccessKernel(heapBase, state, targetCell, object,
                                      index, sourceCell, operation) {
        /* These are ordinary property names, not dense-array offsets. Signed
         * integers, including INT32_MIN, have canonical decimal names too;
         * the shared decimal helpers deliberately handle the negative domain. */
        var digitCount = integerDecimalLengthKernel(index);
        var hash = integerPropertyKeyHashKernel(index, digitCount);
        var digitIndex = 0;
        var currentObject = object;
        while (currentObject !== 0) {
            var objectType = recordType(heapBase, currentObject);
            if (objectType < RecordLayout.HEAP_TYPE_OBJECT) return 0;
            if (objectType > RecordLayout.HEAP_TYPE_BYTECODE_FUNCTION) return 0;
            var property = numericOwnPropertyEntryKernel(
                heapBase, state, currentObject, index, digitCount, hash);
            if (property !== 0) {
                var attributes = ownPropertyEntryAttributesKernel(heapBase, currentObject, property);
                if ((attributes & RecordLayout.PROPERTY_ATTRIBUTE_ACCESSOR) !== 0) return 0;
                var propertyCell = ownPropertyEntryValueCellKernel(
                    heapBase, currentObject, property);
                if (operation === NUMERIC_PROPERTY_WRITE) {
                    if ((attributes & PROPERTY_ATTRIBUTE_WRITABLE) === 0) return 0;
                    copyValueCell(propertyCell, sourceCell);
                }
                else copyValueCell(targetCell, propertyCell);
                return 1;
            }
            if (operation === NUMERIC_PROPERTY_WRITE) currentObject = 0;
            else currentObject = objectPrototype(heapBase, currentObject);
        }
        if (operation === NUMERIC_PROPERTY_WRITE) {
            if (numericPropertyCanCreateKernel(heapBase, state, object, index, digitCount, hash) === 0) return 0;
            var stringBytes = (STRING_CHARS + digitCount +
                RecordLayout.HEAP_RECORD_ALIGNMENT - 1) & (0 - RecordLayout.HEAP_RECORD_ALIGNMENT);
            if (reserveNativeAllocationKernel(
                    heapBase, state, stringBytes) === 0) return 2;
            var stringAddress = engineHeapBump(heapBase, state);
            setRecordType(heapBase, stringAddress, RecordLayout.HEAP_TYPE_STRING);
            setRecordSize(heapBase, stringAddress, stringBytes);
            setRecordMark(heapBase, stringAddress, 0);
            setRecordFlags(heapBase, stringAddress,
                RecordLayout.STRING_KEY_HASH_FLAG | RecordLayout.STRING_LATIN1_FLAG);
            setStringLength(heapBase, stringAddress, digitCount);
            digitIndex = 0;
            while (digitIndex < digitCount) {
                var characterCode = integerDecimalCodeUnitKernel(index, digitIndex);
                setStringCharacterByte(heapBase, stringAddress,
                                       digitIndex, characterCode);
                digitIndex = digitIndex + 1;
            }
            setStringHash(heapBase, stringAddress, hash);
            setEngineHeapBump(heapBase, state, stringAddress + stringBytes);
            var propertyAddress = appendOwnPropertyEntryKernel(
                heapBase, state, object, stringAddress, DEFAULT_PROPERTY_ATTRIBUTES);
            if (propertyAddress === 0) return 2;
            propertyCell = ownPropertyEntryValueCellKernel(heapBase, object, propertyAddress);
            copyValueCell(propertyCell, sourceCell);
            return 1;
        }
        setValueCellUndefined(targetCell);
        return 1;
    }

    function NativeInterpreter(runtime) {
        var constructionStarted = runtime.profileOpcodeCounts ?
            new Date().getTime() : 0;
        var loweringTimings = runtime.profileOpcodeCounts ? {} : null;
        this.runtime = runtime;
        var kernelDependencies = {
            startupHeapMaximumKernel: startupHeapMaximumKernel,
            startupHeapCapacityKernel: startupHeapCapacityKernel,
            configureStartupHeapKernel: configureStartupHeapKernel,
            rebindStartupBuffersKernel: rebindStartupBuffersKernel,
            bufferBackingRecordBytesKernel: bufferBackingRecordBytesKernel,
            reserveExternalBufferKernel: reserveExternalBufferKernel,
            refreshExternalBufferThresholdKernel: refreshExternalBufferThresholdKernel,
            relativeIndexKernel: relativeIndexKernel,
            grownArrayCapacityKernel: HeapRecords.grownArrayCapacity,
            initialArrayCapacityKernel: HeapRecords.initialArrayCapacity,
            denseArrayIndexKernel: HeapRecords.denseArrayIndex,
            argumentRegisterTailKernel: argumentRegisterTailKernel,
            allocateArrayBufferKernel: allocateArrayBufferKernel,
            initializeBufferBackingKernel: initializeBufferBackingKernel,
            allocateArrayKernel: allocateArrayKernel,
            initializeArrayHeaderKernel: initializeArrayHeaderKernel,
            arrayLengthArgumentKernel: arrayLengthArgumentKernel,
            unsignedWordCellKernel: unsignedWordCellKernel,
            unsignedWordLessKernel: unsignedWordLessKernel,
            allocateErrorKernel: allocateErrorKernel,
            errorRecordBytesKernel: errorRecordBytesKernel,
            initializeErrorKernel: initializeErrorKernel,
            raiseErrorKernel: raiseErrorKernel,
            raiseTypeErrorKernel: raiseTypeErrorKernel,
            raiseConstructorErrorKernel: raiseConstructorErrorKernel,
            errorConstructorKernel: errorConstructorKernel,
            allocateObjectKernel: allocateObjectKernel,
            allocateObjectWithPrototypeKernel:
                allocateObjectWithPrototypeKernel,
            raiseReferenceErrorKernel: raiseReferenceErrorKernel,
            propertyAccessTypeErrorKernel: propertyAccessTypeErrorKernel,
            propertyKeyNeedsConversionKernel: propertyKeyNeedsConversionKernel,
            enterPropertyOperationKernel: enterPropertyOperationKernel,
            executeNamedPropertyGetKernel: executeNamedPropertyGetKernel,
            opcodeInstructionWidthKernel: opcodeInstructionWidthKernel,
            setNamedBindingKernel: setNamedBindingKernel,
            typeofNamedBindingKernel: typeofNamedBindingKernel,
            tryOwnDataPropertyGetKernel: tryOwnDataPropertyGetKernel,
            tryOwnDataPropertySetKernel: tryOwnDataPropertySetKernel,
            executeNamedPropertySetKernel: executeNamedPropertySetKernel,
            resumeEnteredPropertyFrameKernel: resumeEnteredPropertyFrameKernel,
            executeInterpreterTransitionsKernel: executeInterpreterTransitionsKernel,
            allocateRegexpKernel: allocateRegexpKernel,
            allocateTypedArrayViewKernel: allocateTypedArrayViewKernel,
            arrayConcatKernel: arrayConcatKernel,
            arrayConstructorKernel: arrayConstructorKernel,
            arrayIntrinsicKernel: arrayIntrinsicKernel,
            findStrictValueInVectorKernel: findStrictValueInVectorKernel,
            arraySliceKernel: arraySliceKernel,
            arrayJoinKernel: arrayJoinKernel,
            joinPrimitiveVectorKernel: joinPrimitiveVectorKernel,
            applyNativeIntrinsicKernel: applyNativeIntrinsicKernel,
            simpleApplyListLengthKernel: simpleApplyListLengthKernel,
            simpleApplyElementCellKernel: simpleApplyElementCellKernel,
            callArgumentSourceCellKernel: callArgumentSourceCellKernel,
            functionBindKernel: functionBindKernel,
            boundFunctionCallKernel: boundFunctionCallKernel,
            readTypedArrayElementKernel: readTypedArrayElementKernel,
            allocateBufferKernel: allocateBufferKernel,
            bufferAllocKernel: bufferAllocKernel,
            bufferConstructorKernel: bufferConstructorKernel,
            bufferCopyKernel: bufferCopyKernel,
            bufferIntrinsicKernel: bufferIntrinsicKernel,
            bytecodeCallKernel: bytecodeCallKernel,
            enterBytecodeFrameKernel: enterBytecodeFrameKernel,
            frameIncomingArgumentCellKernel: frameIncomingArgumentCellKernel,
            isRestrictedPropertyAccessorKernel: isRestrictedPropertyAccessorKernel,
            intrinsicPropertyAccessorKernel: intrinsicPropertyAccessorKernel,
            isLegacyArgumentsDescriptorKernel: isLegacyArgumentsDescriptorKernel,
            isLegacyCallerDescriptorKernel: isLegacyCallerDescriptorKernel,
            legacyFunctionCallerKernel: legacyFunctionCallerKernel,
            findFunctionInvocationKernel: findFunctionInvocationKernel,
            legacyFunctionInvocationKernel: legacyFunctionInvocationKernel,
            legacyFunctionArgumentsKernel: legacyFunctionArgumentsKernel,
            activationBindingOffsetKernel: activationBindingOffsetKernel,
            dateAddIntegerComponentKernel: dateAddIntegerComponentKernel,
            dateArgumentIntegerKernel: dateArgumentIntegerKernel,
            dateDayFromYearKernel: dateDayFromYearKernel,
            dateDaysBeforeMonthKernel: dateDaysBeforeMonthKernel,
            dateIntrinsicKernel: dateIntrinsicKernel,
            dateTimeClipKernel: dateTimeClipKernel,
            dateReceiverValueCellKernel: dateReceiverValueCellKernel,
            dateLeapYearKernel: dateLeapYearKernel,
            dateMonthFromDayKernel: dateMonthFromDayKernel,
            dateNumericValueCellKernel: dateNumericValueCellKernel,
            dateWithinDayUnitKernel: dateWithinDayUnitKernel,
            deletePropertyKernel: deletePropertyKernel,
            deletePropertyInstructionKernel: deletePropertyInstructionKernel,
            decodeURIIntrinsicKernel: decodeURIIntrinsicKernel,
            uriEscapedByteKernel: uriEscapedByteKernel,
            uriDecodedCodePointKernel: uriDecodedCodePointKernel,
            uriReservedKernel: uriReservedKernel,
            dateYearFromDayKernel: dateYearFromDayKernel,
            ffiCallKernel: ffiCallKernel,
            emptyEvalSourceKernel: emptyEvalSourceKernel,
            ensureArrayCapacityKernel: ensureArrayCapacityKernel,
            growArrayCapacityKernel: growArrayCapacityKernel,
            evalIntrinsicKernel: evalIntrinsicKernel,
            compileEvalKernel: compileEvalKernel,
            enterCompiledEvalKernel: enterCompiledEvalKernel,
            instantiateDirectEvalDeclarationsKernel: instantiateDirectEvalDeclarationsKernel,
            floorDivideDateIntegerKernel: floorDivideDateIntegerKernel,
            functionConstructorKernel: functionConstructorKernel,
            functionToStringKernel: functionToStringKernel,
            formatDoubleStringKernel: formatDoubleStringKernel,
            getKeysKernel: getKeysKernel,
            ownKeyPositionBeforeKernel: ownKeyPositionBeforeKernel,
            siftOwnKeyOrderKernel: siftOwnKeyOrderKernel,
            orderOwnKeyVectorKernel: orderOwnKeyVectorKernel,
            growNativeHeapLimitKernel: growNativeHeapLimitKernel,
            postCollectionHeapLimitKernel: postCollectionHeapLimitKernel,
            clearNativePropertyCacheKernel: clearNativePropertyCacheKernel,
            findCachedOwnObjectPropertyKernel: findCachedOwnObjectPropertyKernel,
            hintedOwnPropertyEntryKernel: hintedOwnPropertyEntryKernel,
            validOwnPropertySlotHintKernel: validOwnPropertySlotHintKernel,
            stringKeyHashKernel: stringKeyHashKernel,
            initializeUnhashedStringKernel: initializeUnhashedStringKernel,
            computeStringKeyHashKernel: computeStringKeyHashKernel,
            integerPropertyKeyHashKernel: integerPropertyKeyHashKernel,
            stringHashStep: HeapRecords.stringHashStep,
            clearAbsentValueCellsKernel: clearAbsentValueCellsKernel,
            setArrayLengthKernel: setArrayLengthKernel,
            concatenateStringsKernel: concatenateStringsKernel,
            balanceStringTreesKernel: balanceStringTreesKernel,
            joinBalancedStringTreesKernel: joinBalancedStringTreesKernel,
            stringJoinRecordBoundKernel: stringJoinRecordBoundKernel,
            allocateStringSequenceKernel: allocateStringSequenceKernel,
            stringAppendTailLengthKernel: stringAppendTailLengthKernel,
            stringAppendTailRecordBoundKernel: stringAppendTailRecordBoundKernel,
            stringAppendTailKernel: stringAppendTailKernel,
            stringAppendCapacityKernel: stringAppendCapacityKernel,
            allocateStringAppendBackingKernel: allocateStringAppendBackingKernel,
            extendStringAppendKernel: extendStringAppendKernel,
            appendStringBlockKernel: appendStringBlockKernel,
            stringAppendRecordBoundKernel: stringAppendRecordBoundKernel,
            stringNormalizationBoundKernel: stringNormalizationBoundKernel,
            stringNormalizationRecordBoundKernel: stringNormalizationRecordBoundKernel,
            stringNormalizedDepthBoundKernel: stringNormalizedDepthBoundKernel,
            normalizeStringTreeKernel: normalizeStringTreeKernel,
            flatStringAllocationBytesKernel: flatStringAllocationBytesKernel,
            heapMarkKernel: heapMarkKernel,
            heapSweepKernel: heapSweepKernel,
            initializeProgramCallableKernel: initializeProgramCallableKernel,
            programCallableRecordBytesKernel: programCallableRecordBytesKernel,
            initializeRestrictedPropertyKernel: initializeRestrictedPropertyKernel,
            initializeRegisterBankKernel: initializeRegisterBankKernel,
            prepareProgramActivationLayoutKernel: prepareProgramActivationLayoutKernel,
            copyActivationRegistersKernel: copyActivationRegistersKernel,
            booleanBranchMatchesKernel: booleanBranchMatchesKernel,
            copyProgramRegisterConstantsKernel: copyProgramRegisterConstantsKernel,
            executionProgramConstantsKernel: executionProgramConstantsKernel,
            prepareConstantPoolKernel: prepareConstantPoolKernel,
            initializeDataPropertyKernel: initializeDataPropertyKernel,
            instantiateGlobalDeclarationsKernel:
                instantiateGlobalDeclarationsKernel,
            callableDeclarationListKernel: callableDeclarationListKernel,
            instantiateGlobalDeclarationListKernel: instantiateGlobalDeclarationListKernel,
            initializeProgramVectorKernel: initializeProgramVectorKernel,
            initializeIntegerVectorKernel: initializeIntegerVectorKernel,
            integerVectorRecordBytesKernel: integerVectorRecordBytesKernel,
            argumentRegisterVectorKernel: argumentRegisterVectorKernel,
            interpreterKernel: interpreterKernel,
            prepareExecutionBytecodeKernel: prepareExecutionBytecodeKernel,
            canonicalBytecodeWordKernel: canonicalBytecodeWordKernel,
            wideBytecodeOperandKernel: wideBytecodeOperandKernel,
            executionBytecodeAddressKernel: executionBytecodeAddressKernel,
            bytecodePreparationExitKernel: bytecodePreparationExitKernel,
            intrinsicCallKernel: intrinsicCallKernel,
            guestImplementationCellKernel: guestImplementationCellKernel,
            enterGuestBuiltinKernel: enterGuestBuiltinKernel,
            enterGuestConstructorKernel: enterGuestConstructorKernel,
            enterPropertyGetterKernel: enterPropertyGetterKernel,
            isESWhiteSpaceKernel: isESWhiteSpaceKernel,
            instanceofKernel: instanceofKernel,
            typedArrayMetadataGetKernel: typedArrayMetadataGetKernel,
            argumentsMappedCellKernel: argumentsMappedCellKernel,
            resolveLocalBindingCellKernel: resolveLocalBindingCellKernel,
            environmentCellOwnerKernel: environmentCellOwnerKernel,
            immutableBindingCellKernel: immutableBindingCellKernel,
            doubleCellToInt32Kernel: doubleCellToInt32Kernel,
            canonicalizeNumberCellKernel: canonicalizeNumberCellKernel,
            mathIntrinsicKernel: mathIntrinsicKernel,
            mathPowerNumericInputsKernel: mathPowerNumericInputsKernel,
            roundLargeNumberKernel: roundLargeNumberKernel,
            numericPropertyAccessKernel: numericPropertyAccessKernel,
            numericPropertyCanCreateKernel: numericPropertyCanCreateKernel,
            numericOwnPropertyEntryKernel: numericOwnPropertyEntryKernel,
            numericStringKeyMatchesKernel: numericStringKeyMatchesKernel,
            numberCellToStringKernel: numberCellToStringKernel,
            numberFormatKernel: numberFormatKernel,
            numberToStringKernel: numberToStringKernel,
            integerRadixStringKernel: integerRadixStringKernel,
            unsignedRadixStringKernel: unsignedRadixStringKernel,
            unsignedRadixQuotientKernel: unsignedRadixQuotientKernel,
            objectDefinePropertyKernel: objectDefinePropertyKernel,
            defineArrayLengthDescriptorKernel: defineArrayLengthDescriptorKernel,
            objectConstructorKernel: objectConstructorKernel,
            boxPrimitiveKernel: boxPrimitiveKernel,
            objectCreateKernel: objectCreateKernel,
            objectHasOwnPropertyKernel: objectHasOwnPropertyKernel,
            copyStringToNativeASCIIBufferKernel:
                copyStringToNativeASCIIBufferKernel,
            convertValueToNumberKernel: convertValueToNumberKernel,
            objectUsesDefaultPrimitiveConversionKernel:
                objectUsesDefaultPrimitiveConversionKernel,
            parseFloatIntrinsicKernel: parseFloatIntrinsicKernel,
            scanDecimalDigitsKernel: scanDecimalDigitsKernel,
            isASCIIDecimalDigitKernel: isASCIIDecimalDigitKernel,
            isNaNIntrinsicKernel: isNaNIntrinsicKernel,
            parseIntIntrinsicKernel: parseIntIntrinsicKernel,
            namedArrayIndexCellKernel: namedArrayIndexCellKernel,
            primitiveWrapperValueCellKernel: primitiveWrapperValueCellKernel,
            legacyPrototypeAccessorKernel: legacyPrototypeAccessorKernel,
            booleanPrototypeCallKernel: booleanPrototypeCallKernel,
            programArgumentCellKernel: programArgumentCellKernel,
            programBooleanArgumentKernel: programBooleanArgumentKernel,
            programCallableKernel: programCallableKernel,
            programCreateKernel: programCreateKernel,
            reserveUnpublishedProgramRecordKernel: reserveUnpublishedProgramRecordKernel,
            allocateBackedProgramDataKernel: allocateBackedProgramDataKernel,
            reserveBackedProgramDataKernel: reserveBackedProgramDataKernel,
            initializeBackedProgramDataKernel: initializeBackedProgramDataKernel,
            programDebugLocationCellKernel: programDebugLocationCellKernel,
            reportGuestStackKernel: reportGuestStackKernel,
            diagnosticFilenameKernel: diagnosticFilenameKernel,
            programSetBindingNameKernel: programSetBindingNameKernel,
            programIntArgumentKernel: programIntArgumentKernel,
            bufferIsBufferKernel: bufferIsBufferKernel,
            programSetCodeKernel: programSetCodeKernel,
            programSetConstantKernel: programSetConstantKernel,
            programSetArgumentListKernel: programSetArgumentListKernel,
            programSetVectorKernel: programSetVectorKernel,
            integerDecimalLengthKernel: integerDecimalLengthKernel,
            integerDecimalCodeUnitKernel: integerDecimalCodeUnitKernel,
            indirectStringCharacterCodeUnitKernel: indirectStringCharacterCodeUnitKernel,
            regexpTestKernel: regexpTestKernel,
            regexpConstructorKernel: regexpConstructorKernel,
            rebuildNativeAllocatorKernel: rebuildNativeAllocatorKernel,
            nativeCollectorClockKernel: nativeCollectorClockKernel,
            releaseNativeCachedFramesKernel: releaseNativeCachedFramesKernel,
            restoreContextActiveFrameKernel:
                restoreContextActiveFrameKernel,
            returnFromBytecodeKernel: returnFromBytecodeKernel,
            userExecutionContextKernel: userExecutionContextKernel,
            reserveNativeAllocationKernel: reserveNativeAllocationKernel,
            nativeTailAllocationLimitKernel: nativeTailAllocationLimitKernel,
            reservePortableRecordKernel: reservePortableRecordKernel,
            initializePortableRecordKernel: initializePortableRecordKernel,
            stringKeysEqualKernel: stringKeysEqualKernel,
            equalLengthStringKeysEqualKernel: equalLengthStringKeysEqualKernel,
            stringIntrinsicKernel: stringIntrinsicKernel,
            stringCharacterIntrinsicKernel: stringCharacterIntrinsicKernel,
            stringConstructorKernel: stringConstructorKernel,
            stringCharacterCodeUnit: stringCharacterCodeUnit,
            stringTreeDepthKernel: stringTreeDepthKernel,
            allocateStringRopeKernel: allocateStringRopeKernel,
            allocateFlatStringConcatenationKernel:
                allocateFlatStringConcatenationKernel,
            allocateStringSliceKernel: allocateStringSliceKernel,
            stringNumericValueKernel: stringNumericValueKernel,
            stringReplaceKernel: stringReplaceKernel,
            strictValueCellsEqualKernel: strictValueCellsEqualKernel,
            sameValueCellsKernel: sameValueCellsKernel,
            isNegativeZeroCellKernel: isNegativeZeroCellKernel,
            valueCellTruthyKernel: valueCellTruthyKernel,
            typeofValueKernel: typeofValueKernel,
            typedArrayConstructorKernel: typedArrayConstructorKernel,
            typedArrayElementBytesKernel: typedArrayElementBytesKernel,
            typedArrayLengthArgumentKernel: typedArrayLengthArgumentKernel,
            typedArraySetKernel: typedArraySetKernel,
            unwindExceptionKernel: unwindExceptionKernel,
            findNativeCatchFrameKernel: findNativeCatchFrameKernel,
            enterExceptionHandlerKernel: enterExceptionHandlerKernel,
            uriStringIntrinsicKernel: uriStringIntrinsicKernel,
            uriHexValueKernel: uriHexValueKernel,
            hexadecimalStringNumberKernel: hexadecimalStringNumberKernel,
            powerOfTwoIntegerStringKernel: powerOfTwoIntegerStringKernel,
            integerDigitKernel: integerDigitKernel,
            decimalPrefixNumberKernel: decimalPrefixNumberKernel,
            infinityWordKernel: infinityWordKernel,
            specialStringNumericValueKernel: specialStringNumericValueKernel,
            uriComponentSafeKernel: uriComponentSafeKernel,
            setURIStringCodeUnitKernel: setURIStringCodeUnitKernel,
            appendURIPercentByteKernel: appendURIPercentByteKernel,
            writeTypedArrayElementKernel: writeTypedArrayElementKernel,
            clampedByteValueKernel: clampedByteValueKernel,
            unsupportedDiagnosticExitKernel: unsupportedDiagnosticExitKernel,
            unsupportedExitKernel: unsupportedExitKernel,
            integerAddSubtractKernel: integerAddSubtractKernel,
            recordOpcodeOperandTagsKernel: recordOpcodeOperandTagsKernel,
            primitiveCellToInt32Kernel: primitiveCellToInt32Kernel,
            nonIntegerCellToInt32Kernel: nonIntegerCellToInt32Kernel
        };
        var propertyKernelName;
        for (propertyKernelName in NativeFreeIndexKernels) {
            if (Object.prototype.hasOwnProperty.call(NativeFreeIndexKernels, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = NativeFreeIndexKernels[propertyKernelName];
            }
        }
        for (propertyKernelName in MemoryTransferKernels.functions) {
            if (Object.prototype.hasOwnProperty.call(MemoryTransferKernels.functions, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = MemoryTransferKernels.functions[propertyKernelName];
            }
        }
        for (propertyKernelName in LexicalEnvironmentKernels.functions) {
            if (Object.prototype.hasOwnProperty.call(LexicalEnvironmentKernels.functions, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = LexicalEnvironmentKernels.functions[propertyKernelName];
            }
        }
        for (propertyKernelName in ObjectOperationKernels.functions) {
            if (Object.prototype.hasOwnProperty.call(ObjectOperationKernels.functions, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = ObjectOperationKernels.functions[propertyKernelName];
            }
        }
        for (propertyKernelName in ProgramStorageKernels) {
            if (Object.prototype.hasOwnProperty.call(ProgramStorageKernels, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = ProgramStorageKernels[propertyKernelName];
            }
        }
        for (propertyKernelName in NumberFormatKernels.functions) {
            if (Object.prototype.hasOwnProperty.call(NumberFormatKernels.functions, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = NumberFormatKernels.functions[propertyKernelName];
            }
        }
        for (propertyKernelName in PropertyStorageKernels) {
            if (Object.prototype.hasOwnProperty.call(PropertyStorageKernels, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = PropertyStorageKernels[propertyKernelName];
            }
        }
        for (propertyKernelName in PropertySemantics.functions) {
            if (Object.prototype.hasOwnProperty.call(PropertySemantics.functions, propertyKernelName)) {
                kernelDependencies[propertyKernelName] = PropertySemantics.functions[propertyKernelName];
            }
        }
        kernelDependencies.rejectedPropertyWriteKernel = rejectedPropertyWriteKernel;
        kernelDependencies.typeErrorAtInstructionKernel = typeErrorAtInstructionKernel;
        kernelDependencies.namedPropertyOwnerKernel = namedPropertyOwnerKernel;
        kernelDependencies.namedPrototypePropertyOwnerKernel = namedPrototypePropertyOwnerKernel;
        var snapshotRequested = runtime.nativeSnapshotRead ||
                                runtime.nativeSnapshotWrite;
        var kernelConstants = nativeKernelBindings(
            runtime.profileOpcodeCounts,
            runtime.heapRecords.constructor.KernelConstants,
            runtime.nativeOperandPredecode);
        /* Loading validates the executable contract version, not current
         * source text. Only builders need the source fingerprint metadata. */
        var snapshotNeedsSource = !!runtime.nativeSnapshotWrite;
        var kernelSource = null;
        if (snapshotNeedsSource) {
            kernelSource = nativeExecutionKernel.toString();
            var kernelDependencyNames = [];
            var kernelDependencyName;
            for (kernelDependencyName in kernelDependencies) {
                if (Object.prototype.hasOwnProperty.call(
                        kernelDependencies, kernelDependencyName)) {
                    kernelDependencyNames.push(kernelDependencyName);
                }
            }
            kernelDependencyNames.sort();
            var kernelDependencyIndex = 0;
            while (kernelDependencyIndex < kernelDependencyNames.length) {
                kernelDependencyName =
                    kernelDependencyNames[kernelDependencyIndex++];
                kernelSource += "\n" +
                    kernelDependencies[kernelDependencyName].toString();
            }
            var kernelConstantNames = [];
            var kernelConstantName;
            for (kernelConstantName in kernelConstants) {
                if (Object.prototype.hasOwnProperty.call(
                        kernelConstants, kernelConstantName)) {
                    kernelConstantNames.push(kernelConstantName);
                }
            }
            kernelConstantNames.sort();
            var kernelConstantIndex = 0;
            while (kernelConstantIndex < kernelConstantNames.length) {
                kernelConstantName = kernelConstantNames[kernelConstantIndex++];
                kernelSource += "\n" + kernelConstantName + "=" +
                    kernelConstants[kernelConstantName];
            }
        }
        var snapshotMetadata = null;
        var kernelCompiler = new KernelCompiler();
        var preparedKernelSource = null;
        if (snapshotRequested) {
            if (snapshotNeedsSource) {
                var preparationStarted = new Date().getTime();
                preparedKernelSource = kernelCompiler.prepareSource(kernelSource);
                if (runtime.nativeSnapshotWrite) {
                    reportSnapshot("parsed and fingerprinted native kernel in " +
                        (new Date().getTime() - preparationStarted) + " ms" +
                        " (parse " + preparedKernelSource.timings.parse +
                        ", fingerprint " + preparedKernelSource.timings.fingerprint + ")");
                }
            }
            snapshotMetadata = {
                /* Bump this whenever backend or macro-assembler changes alter
                 * the executable contract without changing kernel source. */
                compilerVersion: HeapRecords.NativeInterpreterContractVersion,
                operandMode: runtime.nativeOperandPredecode ? 1 : 0,
                optimizationMode: runtime.kernelOptimization === "none" ? 1 : 0,
                profileMode: runtime.profileOpcodeCounts ? 1 : 0,
                sourceHash: snapshotNeedsSource ?
                    preparedKernelSource.fingerprint : 0,
                skipSourceHash: !snapshotNeedsSource
            };
        }
        this.snapshotMetadata = snapshotMetadata;
        var x86Backend = new X86Backend({captureAssembly: false, captureBytes: false,
                                       registerCount: 4,
                                       dispatchStrategy: "balanced"});
        var loadedSnapshot = false;
        if (runtime.nativeSnapshotRead) {
            this.ir = null;
            this.js = null;
            this.nativeResult = x86Backend.loadExecutableSnapshot(
                runtime.nativeSnapshotRead, snapshotMetadata);
            this.nativeResult.registerAllocation = {
                ebx: "local:registerAddress", esi: "local:pc",
                edi: "local:bytecodeAddress", edx: "argument:heapBase"
            };
            if (runtime.kernelOptimization === "none") {
                this.nativeResult.registerAllocation = {};
            }
            loadedSnapshot = true;
            if (loweringTimings) {
                loweringTimings.source = 0;
                loweringTimings.parse = 0;
                loweringTimings.collect = 0;
                loweringTimings.lower = 0;
            }
        } else {
            if (runtime.nativeSnapshotWrite) {
                reportSnapshot("lowering native interpreter kernel");
            }
            var compilerOptions = {
                additionalEntries: ["reportGuestStackKernel", "startupHeapMaximumKernel",
                    "startupHeapCapacityKernel", "configureStartupHeapKernel",
                    "rebindStartupBuffersKernel"],
                optimization: runtime.kernelOptimization,
                preparedSource: preparedKernelSource,
                constantBindings: kernelConstants,
                constantNamespaces: {
                    InstructionWords: {
                        SET_PROPERTY: Bytecode.WIDTHS[Bytecode.SET_PROPERTY],
                        SET_PROPERTY_CONST: Bytecode.WIDTHS[Bytecode.SET_PROPERTY_CONST]
                    },
                    PropertyOperation: PropertyOperations.slots,
                    AdditionDateHint: PropertyOperations.dateHints,
                    PropertyInstructionResult: PropertyInstructionResult,
                    GlobalDeclarationResult: GlobalDeclarationResult,
                    OwnDataProbeResult: OwnDataProbeResult,
                    CallArgumentMode: CallArgumentMode,
                    ActivationLayout: HeapRecords.ActivationLayout,
                    HeapSizePolicy: HeapSizePolicy,
                    DescriptorFields: PropertySemantics.namespaces.DescriptorFields,
                    PropertyAttributes: PropertySemantics.namespaces.PropertyAttributes,
                    VirtualPropertyKind: PropertySemantics.namespaces.VirtualPropertyKind,
                    ObjectClassFlags: HeapRecords.ObjectClassFlags,
                    DescriptorReject: PropertySemantics.namespaces.DescriptorReject,
                    DescriptorFieldIndex: ObjectOperationKernels.descriptorFieldIndices,
                    EnumerationMode: ObjectOperationKernels.EnumerationMode,
                    PropertyDeleteResult: ObjectOperationKernels.PropertyDeleteResult,
                    PropertyWriteAction: PropertySemantics.namespaces.PropertyWriteAction,
                    RecordLayout: RecordLayout,
                    DiagnosticLayout: DiagnosticLayout,
                    Bytecode: Bytecode,
                    NativeIntrinsics: NativeIntrinsics,
                    IntrinsicCallLayout: IntrinsicCallLayout,
                    RuntimeSupportLayout: RuntimeSupportLayout,
                    CollectorLayout: HeapSweeper.kernelNamespaces.CollectorLayout,
                    MarkStatus: HeapSweeper.kernelNamespaces.MarkStatus,
                    Exit: Exit
                },
                registerPreferences: ["heapBase", "state", "budget"],
                registerPreferencesByFunction: {
                    interpreterKernel: ["registerAddress", "pc", "bytecodeAddress", "heapBase"]
                },
                timings: loweringTimings
            };
            if (runtime.kernelSourceReader) {
                var provenanceStarted = new Date().getTime();
                var SourceRegistry = X86Backend.debugSupport().Sources;
                compilerOptions.debugSources = new SourceRegistry(runtime.kernelSourceReader);
                if (runtime.nativeSnapshotWrite) reportSnapshot("resolved canonical kernel debug sources in " +
                    (new Date().getTime() - provenanceStarted) + " ms");
            }
            var graphLoweringStarted = runtime.nativeSnapshotWrite ?
                new Date().getTime() : 0;
            this.ir = kernelCompiler.compileGraph(
                nativeExecutionKernel, kernelDependencies, compilerOptions);
            if (runtime.nativeSnapshotWrite) {
                reportSnapshot("lowered native interpreter kernel in " +
                    (new Date().getTime() - graphLoweringStarted) + " ms" +
                    " (reused " + this.ir.preparation.reusedFunctions +
                    ", reparsed " + this.ir.preparation.parsedFunctions + " functions)");
            }
        }
        var loweringFinished = constructionStarted ?
            new Date().getTime() : 0;
        if (runtime.profileOpcodeCounts && this.ir && this.ir.inlining) {
            var inlineCandidates = this.ir.inlining.eligibleFunctions;
            var inlineNames = [], inlineIndex = 0;
            while (inlineIndex < inlineCandidates.length) {
                var inlineCandidate = inlineCandidates[inlineIndex++];
                inlineNames.push(inlineCandidate.name + ":" + inlineCandidate.nodes);
            }
            reportSnapshot("native kernel small-body inlining: " +
                this.ir.inlining.callSites + " sites; eligible " + inlineNames.join(" "));
        }
        /* The MMVM host executes the i386 backend directly.  Building the
         * enormous JavaScript reference function there wastes startup time,
         * and Firefox 1's emitter cannot safely compile the growing function
         * graph.  Node has no executable-memory backend, so it continues to
         * compile and execute this exact IR through the JS backend. */
        if (!loadedSnapshot && !x86Backend.ffi.isMMVM) {
            if (runtime.nativeSnapshotWrite) reportSnapshot("compiling JS execution kernel");
            var jsCompilationStarted = runtime.nativeSnapshotWrite ? new Date().getTime() : 0;
            this.js = new JSBackend().compile(this.ir);
            if (runtime.nativeSnapshotWrite) reportSnapshot("compiled JS execution kernel in " +
                (new Date().getTime() - jsCompilationStarted) + " ms");
        } else this.js = null;
        var jsBackendFinished = constructionStarted ?
            new Date().getTime() : 0;
        var backendTimings = runtime.profileOpcodeCounts ? {} : null;
        if (!loadedSnapshot) {
            if (runtime.nativeSnapshotWrite) {
                reportSnapshot("assembling native interpreter kernel");
            }
            x86Backend.timings = backendTimings;
            var assemblyStarted = runtime.nativeSnapshotWrite ?
                new Date().getTime() : 0;
            this.nativeResult = x86Backend.compile(this.ir);
            if (runtime.nativeSnapshotWrite) {
                reportSnapshot("assembled native interpreter kernel in " +
                    (new Date().getTime() - assemblyStarted) + " ms");
            }
            if (runtime.nativeSnapshotWrite &&
                !runtime.deferNativeSnapshotWrite) {
                if (!x86Backend.writeExecutableSnapshot(
                        runtime.nativeSnapshotWrite, this.nativeResult,
                        snapshotMetadata)) {
                    throw new Error("could not write native snapshot: " +
                                    runtime.nativeSnapshotWrite);
                }
                reportSnapshot("wrote native snapshot: " +
                               runtime.nativeSnapshotWrite + " (" +
                               this.nativeResult.length + " bytes)");
            }
        } else {
            backendTimings = backendTimings || {};
            backendTimings.analysis = 0;
            backendTimings.emit = 0;
            backendTimings.resolve = 0;
            backendTimings.install = 0;
            reportSnapshot("loaded native snapshot: " +
                           runtime.nativeSnapshotRead + " (" +
                           this.nativeResult.length + " bytes" +
                           ", version checked)");
        }
        var nativeBackendFinished = constructionStarted ?
            new Date().getTime() : 0;
        /* Construction below interns and allocates enough support data to
         * trigger a collection on a pressured runtime. Publish the engine
         * state before those allocations so it, and the platform-services
         * record reachable from it, participate in the ordinary root graph. */
        this.nativeFreeRegionsOwned = false;
        this.allocatorObservedCollections = 0;
        this.borrowedFreeBlocks = null;
        this.freeIndexReuseCount = 0;
        this.freeIndexRebuildCount = 0;
        this.freeIndexRebuildElapsedMs = 0;
        this.stateAddress = runtime.heapRecords.allocateEngineState();
        runtime.heapRecords.setEngineExternalBufferBytes(this.stateAddress,
            runtime.heapRecords.externalBackingBytes);
        this.statePayload = runtime.heapRecords.engineStatePayloadAddress(
            this.stateAddress);
        runtime.heapRecords.setEngineGCRoot(
            this.stateAddress, runtime.globalObject.heapAddress);
        /* Contexts normally join the native GC list through
         * Runtime.registerContext(). The bootstrap context predates the
         * NativeInterpreter, however, so import every existing context when
         * native ownership begins. Without this handoff a suspended module or
         * self-hosted compiler context is collectible whenever it is not on
         * the current frame chain. */
        var contextHead = 0;
        var contextIndex = runtime.contexts.length;
        while (contextIndex > 0) {
            var existingContext = runtime.contexts[--contextIndex];
            runtime.heapRecords.setContextNext(
                existingContext.heapAddress, contextHead);
            contextHead = existingContext.heapAddress;
        }
        runtime.heapRecords.setEngineGCContextHead(
            this.stateAddress, contextHead);
        runtime.heapRecords.setEngineGCNativeFunctionHead(
            this.stateAddress, runtime.nativeCallbackRootHead);
        this.persistentRootSlots = {};
        var retainedProgramKey;
        for (retainedProgramKey in runtime.retainedProgramAddresses) {
            if (Object.prototype.hasOwnProperty.call(
                    runtime.retainedProgramAddresses, retainedProgramKey)) {
                this.registerPersistentRoot(
                    runtime.retainedProgramAddresses[retainedProgramKey]);
            }
        }
        var persistentHostRootIndex = 0;
        while (persistentHostRootIndex < runtime.hostRoots.length) {
            var persistentHostRoot =
                runtime.hostRoots[persistentHostRootIndex++];
            if (persistentHostRoot && persistentHostRoot.heapAddress) {
                this.registerPersistentRoot(persistentHostRoot.heapAddress);
            }
        }
        runtime.nativeInterpreter = this;
        this.platformServicesAddress =
            runtime.heapRecords.allocatePlatformServices();
        runtime.heapRecords.setEnginePlatformServices(
            this.stateAddress, this.platformServicesAddress);
        if (this.nativeResult.fn) {
            runtime.heapRecords.setPlatformStrtodPointer(
                this.platformServicesAddress, x86Backend.ffi.resolve("strtod"));
            runtime.heapRecords.setPlatformMallocPointer(
                this.platformServicesAddress, x86Backend.ffi.resolve("malloc"));
            runtime.heapRecords.setPlatformFreePointer(
                this.platformServicesAddress, x86Backend.ffi.resolve("free"));
            runtime.heapRecords.setPlatformSnprintfPointer(
                this.platformServicesAddress,
                x86Backend.ffi.resolve("snprintf"));
            runtime.heapRecords.setPlatformMemsetPointer(
                this.platformServicesAddress, x86Backend.ffi.resolve("memset"));
            runtime.heapRecords.setPlatformCallocPointer(
                this.platformServicesAddress, x86Backend.ffi.resolve("calloc"));
        }
        this.stringSupportAddress = runtime.heapRecords.allocateValueVector(
            RuntimeSupportLayout.COUNT);
        this.setPropertyOperations(runtime.propertyOperationsAddress || 0);
        var bytecodeLayout = runtime.heapRecords.allocateValueVector(
            Bytecode.NAMES.length * BYTECODE_LAYOUT_STRIDE);
        var bytecodeOpcode = 0;
        while (bytecodeOpcode < Bytecode.NAMES.length) {
            var bytecodeLayoutIndex = bytecodeOpcode * BYTECODE_LAYOUT_STRIDE;
            runtime.valueCells.writePrimitiveAt(runtime.heapRecords.vectorCell(
                bytecodeLayout, bytecodeLayoutIndex + BYTECODE_LAYOUT_WIDTH),
                Bytecode.WIDTHS[bytecodeOpcode] || 0);
            runtime.valueCells.writePrimitiveAt(runtime.heapRecords.vectorCell(
                bytecodeLayout, bytecodeLayoutIndex + BYTECODE_LAYOUT_REGISTER_MASK),
                Bytecode.NATIVE_REGISTER_MASKS[bytecodeOpcode] || 0);
            bytecodeOpcode++;
        }
        runtime.heapRecords.setVectorLength(bytecodeLayout,
            Bytecode.NAMES.length * BYTECODE_LAYOUT_STRIDE);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BYTECODE_LAYOUT), bytecodeLayout);
        var callMetadataTable = runtime.heapRecords.allocateIntegerVectorFromValues(
            NativeIntrinsics.createCallMetadata());
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.INTRINSIC_CALL_METADATA),
            callMetadataTable);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.CHAR_AT_KEY),
            runtime.internStringAddress("charAt"));
        var objectClassIndex = 0;
        var descriptorKeyIndex = 0;
        while (descriptorKeyIndex < ObjectOperationKernels.descriptorFieldNames.length) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress, RuntimeSupportLayout.DESCRIPTOR_KEYS_BASE + descriptorKeyIndex),
                runtime.internStringAddress(ObjectOperationKernels.descriptorFieldNames[descriptorKeyIndex]));
            descriptorKeyIndex++;
        }
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BYTE_LENGTH_KEY), runtime.internStringAddress("byteLength"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BYTE_OFFSET_KEY), runtime.internStringAddress("byteOffset"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.JOIN_KEY), runtime.internStringAddress("join"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.COMMA_STRING), runtime.internStringAddress(","));
        while (objectClassIndex < HeapRecords.ObjectClassNames.length) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress, RuntimeSupportLayout.OBJECT_TAG_BASE + objectClassIndex),
                runtime.internStringAddress("[object " + HeapRecords.ObjectClassNames[objectClassIndex] + "]"));
            objectClassIndex++;
        }
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.CHAR_AT_FUNCTION),
            runtime.stringMethods.charAt.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.EMPTY_STRING),
            runtime.internStringAddress(""));
        var characterIndex = 0;
        while (characterIndex < 256) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                characterIndex + RuntimeSupportLayout.ASCII_STRING_BASE),
                runtime.internStringAddress(
                    String.fromCharCode(characterIndex)));
            characterIndex++;
        }
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BUFFER_PROTOTYPE),
            runtime.bufferSupport.prototype.heapAddress);
        var objectPrototypeSupportCell = runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.OBJECT_PROTOTYPE);
        if (runtime.objectPrototype) {
            runtime.valueCells.writeReferenceAt(objectPrototypeSupportCell,
                runtime.objectPrototype.heapAddress);
        } else runtime.writeHeapValue(objectPrototypeSupportCell, undefined);
        var stringPrototypeSupportCell = runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.STRING_PROTOTYPE);
        if (runtime.stringPrototype) {
            runtime.valueCells.writeReferenceAt(stringPrototypeSupportCell,
                runtime.stringPrototype.heapAddress);
        } else runtime.writeHeapValue(stringPrototypeSupportCell, undefined);
        var regexpPrototypeSupportCell = runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.REGEXP_PROTOTYPE);
        if (runtime.regexpPrototype) {
            runtime.valueCells.writeReferenceAt(regexpPrototypeSupportCell,
                runtime.regexpPrototype.heapAddress);
        } else runtime.writeHeapValue(regexpPrototypeSupportCell, undefined);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.PROTOTYPE_KEY),
            runtime.internStringAddress("prototype"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.CONSTRUCTOR_KEY),
            runtime.internStringAddress("constructor"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.STRICT_ARGUMENTS_THROWER),
            runtime.strictArgumentsThrower.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.CALLER_KEY),
            runtime.internStringAddress("caller"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.ARGUMENTS_KEY),
            runtime.internStringAddress("arguments"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.LEGACY_ARGUMENTS_PROPERTY),
            runtime.ensureLegacyFunctionArgumentsProperty());
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.LEGACY_CALLER_PROPERTY),
            runtime.ensureLegacyFunctionCallerProperty());
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.RESTRICTED_PROPERTY_MESSAGE),
            runtime.internStringAddress("restricted arguments property"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.NULL_PROPERTY_MESSAGE),
            runtime.internStringAddress("cannot read property of null or undefined"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.TO_OBJECT_NULL_MESSAGE),
            runtime.internStringAddress("cannot convert null or undefined to object"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.WRITE_NO_SETTER_MESSAGE),
            runtime.internStringAddress("property has no setter"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.WRITE_NON_WRITABLE_MESSAGE),
            runtime.internStringAddress("property is not writable"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.WRITE_NOT_EXTENSIBLE_MESSAGE),
            runtime.internStringAddress("object is not extensible"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.DELETE_NON_CONFIGURABLE_MESSAGE),
            runtime.internStringAddress("property is not configurable"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.DATE_RECEIVER_MESSAGE),
            runtime.internStringAddress("Date method receiver is not a Date"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.PROTOTYPE_CHANGE_MESSAGE),
            runtime.internStringAddress("cannot change prototype: cyclic chain or non-extensible object"));
        var typeofNames = ["undefined", "object", "boolean", "number",
                           "string", "function"];
        var typeofNameIndex = 0;
        while (typeofNameIndex < typeofNames.length) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.TYPE_UNDEFINED + typeofNameIndex),
                runtime.internStringAddress(typeofNames[typeofNameIndex]));
            typeofNameIndex++;
        }
        var regexpClassPatterns = ["\\s", "[A-Za-z_$]",
            "[A-Za-z0-9_$]", "[0-9]", "[0-9A-Fa-f]"];
        var regexpClassIndex = 0;
        while (regexpClassIndex < regexpClassPatterns.length) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.REGEXP_CLASS_BASE + regexpClassIndex),
                runtime.internStringAddress(
                    regexpClassPatterns[regexpClassIndex]));
            regexpClassIndex++;
        }
        var functionPrototypeSupportCell = runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.FUNCTION_PROTOTYPE);
        if (runtime.functionPrototype) {
            runtime.valueCells.writeReferenceAt(functionPrototypeSupportCell,
                runtime.functionPrototype.heapAddress);
        } else runtime.writeHeapValue(functionPrototypeSupportCell, undefined);
        runtime.writeHeapValue(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.DATE_PROTOTYPE),
            undefined);
        runtime.writeHeapValue(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.DATE_VALUE_KEY),
            undefined);
        runtime.writeHeapValue(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.FUNCTION_PROGRAM_CACHE), undefined);
        var regexpPropertyNames = ["source", "global", "ignoreCase",
                                   "multiline", "lastIndex"];
        var regexpPropertyIndex = 0;
        while (regexpPropertyIndex < regexpPropertyNames.length) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.REGEXP_SOURCE_KEY + regexpPropertyIndex),
                runtime.internStringAddress(
                    regexpPropertyNames[regexpPropertyIndex]));
            regexpPropertyIndex++;
        }
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.EMPTY_REGEXP_SOURCE),
            runtime.internStringAddress("(?:)"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.ARGUMENTS_CALLEE_KEY),
            runtime.internStringAddress("callee"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.ARGUMENTS_LENGTH_KEY),
            runtime.internStringAddress("length"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.NULL_STRING),
            runtime.internStringAddress("null"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.TRUE_STRING),
            runtime.internStringAddress("true"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.FALSE_STRING),
            runtime.internStringAddress("false"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BUFFER_POINTER_KEY),
            runtime.internStringAddress("_nodePointer"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.NUMBER_PROTOTYPE),
            runtime.numberPrototype.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BOOLEAN_PROTOTYPE),
            runtime.booleanPrototype.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.PRIMITIVE_VALUE_KEY),
            runtime.internStringAddress(runtime.primitiveValueKey));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.ARRAY_BUFFER_PROTOTYPE),
            runtime.typedArraySupport.arrayBufferPrototype.heapAddress);
        var typedArrayPrototypeKind = 2;
        while (typedArrayPrototypeKind <= 9) {
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.TYPED_ARRAY_PROTOTYPE_BASE +
                    typedArrayPrototypeKind),
                runtime.typedArraySupport.prototypes[
                    typedArrayPrototypeKind].heapAddress);
            typedArrayPrototypeKind++;
        }
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.UINT8_CLAMPED_ARRAY_PROTOTYPE),
            runtime.typedArraySupport.prototypes[HeapRecords.BufferKinds.UINT8_CLAMPED].heapAddress);
        runtime.writeHeapValue(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.EVAL_COMPILER),
            undefined);
        runtime.writeHeapValue(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.INDIRECT_EVAL_COMPILER), undefined);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.VALUE_OF_KEY),
            runtime.internStringAddress("valueOf"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.TO_STRING_KEY),
            runtime.internStringAddress("toString"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.OBJECT_OBJECT_STRING),
            runtime.internStringAddress("[object Object]"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.BUFFER_KEY),
            runtime.internStringAddress("buffer"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.REFERENCE_ERROR_PROTOTYPE),
            runtime.errorPrototypes.$ReferenceError.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.NAME_KEY),
            runtime.internStringAddress("name"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.MESSAGE_KEY),
            runtime.internStringAddress("message"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.REFERENCE_ERROR_NAME),
            runtime.internStringAddress("ReferenceError"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.NOT_DEFINED_SUFFIX),
            runtime.internStringAddress(" is not defined"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.GLOBAL_DECLARATIONS_KEY),
            runtime.internStringAddress("__guestVMGlobalDeclarations"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.EVAL_FILENAME),
            runtime.internStringAddress("<eval>"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.ARRAY_PROTOTYPE),
            runtime.arrayPrototype.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.EVAL_DECLARATIONS_KEY),
            runtime.internStringAddress("__guestVMEvalDeclarations"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.EVAL_FUNCTION_DECLARATIONS_KEY),
            runtime.internStringAddress("__guestVMEvalFunctionDeclarations"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.GLOBAL_FUNCTION_DECLARATIONS_KEY),
            runtime.internStringAddress("__guestVMGlobalFunctionDeclarations"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.GLOBAL_DECLARATION_MESSAGE),
            runtime.internStringAddress("cannot instantiate global declaration"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.IMMUTABLE_BINDING_MESSAGE),
            runtime.internStringAddress("cannot assign an immutable function name"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.TYPE_ERROR_PROTOTYPE),
            runtime.errorPrototypes.$TypeError.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.TYPE_ERROR_NAME),
            runtime.internStringAddress("TypeError"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress,
            RuntimeSupportLayout.NOT_CALLABLE_MESSAGE),
            runtime.internStringAddress("value is not callable"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.URI_ERROR_PROTOTYPE),
            runtime.errorPrototypes.$URIError.heapAddress);
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.URI_ERROR_NAME),
            runtime.internStringAddress("URIError"));
        runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.MALFORMED_URI_MESSAGE),
            runtime.internStringAddress("URI malformed"));
        var errorConstructorIndex = 0;
        while (errorConstructorIndex < NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES.length) {
            var errorConstructorName = NativeIntrinsics.ERROR_CONSTRUCTOR_NAMES[
                errorConstructorIndex];
            var errorPrototypeSlot = ERROR_CONSTRUCTOR_PROTOTYPE_BASE +
                errorConstructorIndex * ERROR_CONSTRUCTOR_RECORD_STRIDE;
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress, errorPrototypeSlot),
                runtime.errorPrototypes["$" + errorConstructorName].heapAddress);
            runtime.valueCells.writeReferenceAt(runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                errorPrototypeSlot + ERROR_CONSTRUCTOR_NAME_OFFSET),
                runtime.internStringAddress(errorConstructorName));
            errorConstructorIndex++;
        }
        runtime.heapRecords.setVectorLength(
            this.stringSupportAddress, RuntimeSupportLayout.COUNT);
        this.runCount = 0;
        this.instructionCount = 0;
        this.nativeElapsedMs = 0;
        this.runElapsedMs = 0;
        this.allocatorAcquireElapsedMs = 0;
        this.allocatorAcquireCount = 0;
        this.synchronizationCount = 0;
        this.synchronizationElapsedMs = 0;
        this.allocationExitCount = 0;
        this.allocationOpcodeCounts = [];
        this.nextInstructionProfileReport = 25000000;
        this.unsupportedExitCount = 0;
        this.unsupportedOpcodeCounts = [];
        this.unsupportedLocationCounts = {};
        this.fallbackCallCounts = {};
        this.fallbackCallLayouts = {};
        this.fallbackCallArgumentLayouts = {};
        this.fallbackCallHeapLayouts = {};
        this.callRejectCounts = [];
        this.propertyFallbackCounts = {};
        if (runtime.profileOpcodeCounts) {
            var codeLine = "native guest code: pointer=" +
                this.nativeResult.pointer + " bytes=" + this.nativeResult.length;
            var allocation = this.nativeResult.registerAllocation;
            if (allocation) {
                allocation = allocation.interpreterKernel || allocation;
                codeLine += " registers=" +
                    "ebx:" + allocation.ebx + "," +
                    "esi:" + allocation.esi + "," +
                    "edi:" + allocation.edi;
            }
            if (typeof print === "function") print(codeLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(codeLine);
            }
            var timingLine = "native guest compile: lower=" +
                (loweringFinished - constructionStarted) + "ms js=" +
                (jsBackendFinished - loweringFinished) + "ms x86=" +
                (nativeBackendFinished - jsBackendFinished) + "ms total=" +
                (nativeBackendFinished - constructionStarted) + "ms";
            if (typeof print === "function") print(timingLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(timingLine);
            }
            timingLine = "native guest lower stages: source=" +
                loweringTimings.source + "ms parse=" + loweringTimings.parse +
                "ms collect=" + loweringTimings.collect + "ms lower=" +
                loweringTimings.lower + "ms";
            if (typeof print === "function") print(timingLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(timingLine);
            }
            timingLine = "native guest x86 stages: analysis=" +
                backendTimings.analysis + "ms emit=" + backendTimings.emit +
                "ms resolve=" + backendTimings.resolve + "ms install=" +
                backendTimings.install + "ms";
            if (typeof print === "function") print(timingLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(timingLine);
            }
        }
        if (!runtime.retainNativeBuildIR) {
            /* Both execution backends are already compiled. IR is diagnostic
             * state, not an execution dependency. Cross-builds retain their
             * JS functions and x86 bytes for execution/serialization, whereas
             * an installed native entry no longer needs either copy. */
            this.ir = null;
            this.nativeResult.ir = null;
            this.nativeResult.assembly = "";
            if (this.js) this.js.ir = null;
            if (this.nativeResult.fn) {
                this.js = null;
                this.nativeResult.bytes = null;
            }
        }
        runtime.linearHeap.setRecordAllocationProvider(this);
    }

    NativeInterpreter.Exit = Exit;
    NativeInterpreter.CallDiagnostics = CallDiagnostics;

    /* Cold diagnostics only. Never decode by dereferencing a guest value:
     * the failing value may itself be a corrupt reference. Retain numeric
     * payloads when an enum has no name, rather than printing undefined. */
    function describeEncodedDiagnostic(reason, base, name, values, prefix) {
        var payload = reason - base;
        var description = name + "+" + payload;
        if (values) {
            for (var key in values) {
                if (Object.prototype.hasOwnProperty.call(values, key) &&
                        values[key] === payload &&
                        (!prefix || key.indexOf(prefix) === 0)) {
                    return description + " [" + key + "]";
                }
            }
        }
        return description;
    }

    function describeCallRejectReason(reason) {
        var codes = CallDiagnostics;
        for (var name in codes) {
            if (Object.prototype.hasOwnProperty.call(codes, name) &&
                    codes[name] === reason &&
                    (name.indexOf("CALL_REJECT_") === 0 ||
                     name === "CALL_DIAGNOSTIC_FROM_CHAR_CODE_COMPLETE" ||
                     name === "CALL_DIAGNOSTIC_STRING_CONCATENATION_FAILED")) {
                return name;
            }
        }
        if (reason >= codes.CALL_DIAGNOSTIC_PROPERTY_PAIR_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_PROPERTY_PAIR_BASE, "property-pair payload");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_GC_INVALID_REFERENCE_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_GC_INVALID_REFERENCE_BASE, "GC-reference payload");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_ARGUMENT_COUNT_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_ARGUMENT_COUNT_BASE, "argument-count");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_COMPARISON_PAIR_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_COMPARISON_PAIR_BASE, "comparison-pair payload");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_STRING_CONCATENATION_FAILED) {
            return "unclassified diagnostic " + reason;
        }
        if (reason >= codes.CALL_DIAGNOSTIC_ARGUMENT_VALUE_TAG_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_ARGUMENT_VALUE_TAG_BASE, "argument-value-tag", ValueCells.Tags);
        }
        if (reason >= codes.CALL_DIAGNOSTIC_ARGUMENT_DESCRIPTOR_TAG_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_ARGUMENT_DESCRIPTOR_TAG_BASE, "argument-descriptor-tag", ValueCells.Tags);
        }
        if (reason >= codes.CALL_DIAGNOSTIC_ARITHMETIC_PAIR_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_ARITHMETIC_PAIR_BASE, "arithmetic-pair payload");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_HEAP_TYPE_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_HEAP_TYPE_BASE, "heap-type", RecordLayout, "HEAP_TYPE_");
        }
        if (reason >= codes.CALL_DIAGNOSTIC_VALUE_TAG_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_VALUE_TAG_BASE, "value-tag", ValueCells.Tags);
        }
        if (reason >= codes.CALL_DIAGNOSTIC_INTRINSIC_BASE) {
            return describeEncodedDiagnostic(reason,
                codes.CALL_DIAGNOSTIC_INTRINSIC_BASE, "intrinsic", NativeIntrinsics);
        }
        return "unclassified diagnostic " + reason;
    }
    NativeInterpreter.describeCallRejectReason = describeCallRejectReason;

    function sourceLocation(program, pc) {
        var location = null;
        /* A GC diagnostic can put a record address in the PC field. Never
         * scan backwards from an arbitrary address looking for source data. */
        if (program && program.code && program.sourceLocations &&
                pc >= 0 && pc < program.code.length) {
            location = Bytecode.findSourceLocation(program.sourceLocations, pc);
        }
        return {filename: location && location.filename ||
                    program && program.filename || "<source>",
                line: location && location.line || 0,
                column: location && location.column || 0};
    }
    NativeInterpreter.sourceLocation = sourceLocation;

    function reportSnapshot(message) {
        if (typeof print === "function") print(message);
        else if (typeof console !== "undefined" && console.log) {
            console.log(message);
        }
    }

    NativeInterpreter.prototype.setDlsymPointer = function (pointer) {
        this.runtime.heapRecords.setPlatformDlsymPointer(
            this.platformServicesAddress, Number(pointer) | 0);
    };

    NativeInterpreter.prototype.registerNativeFunctionRoot = function (
            address) {
        this.runtime.registerNativeCallbackRoot(address);
    };

    NativeInterpreter.prototype.registerPersistentRoot = function (address) {
        var key = "$" + address;
        var existing = this.persistentRootSlots[key];
        if (existing) {
            existing.count++;
            return;
        }
        var records = this.runtime.heapRecords;
        var slot = records.allocateRootSlot(address,
            records.engineGCRootSlotHead(this.stateAddress));
        this.persistentRootSlots[key] = {slot: slot, count: 1};
        records.setEngineGCRootSlotHead(this.stateAddress, slot);
    };

    NativeInterpreter.prototype.unregisterPersistentRoot = function (address) {
        var key = "$" + address;
        var entry = this.persistentRootSlots[key];
        if (!entry) return;
        if (entry.count > 1) {
            entry.count--;
            return;
        }
        var removed = entry.slot;
        var records = this.runtime.heapRecords;
        var previous = 0;
        var slot = records.engineGCRootSlotHead(this.stateAddress);
        while (slot && slot !== removed) {
            previous = slot;
            slot = records.rootSlotNext(slot);
        }
        if (!slot) return;
        var next = records.rootSlotNext(slot);
        if (previous) records.setRootSlotNext(previous, next);
        else records.setEngineGCRootSlotHead(this.stateAddress, next);
        delete this.persistentRootSlots[key];
    };

    NativeInterpreter.prototype.setGettimeofdayPointer = function (pointer) {
        this.runtime.heapRecords.setPlatformGettimeofdayPointer(
            this.platformServicesAddress, Number(pointer) | 0);
    };

    NativeInterpreter.prototype.setDateSupport = function (prototype, key) {
        this.runtime.valueCells.writeReferenceAt(
            this.runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.DATE_PROTOTYPE), prototype.heapAddress);
        this.runtime.valueCells.writeReferenceAt(
            this.runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.DATE_VALUE_KEY),
            this.runtime.internStringAddress(key));
    };

    NativeInterpreter.prototype.setFunctionProgramCache = function (cache) {
        this.runtime.valueCells.writeReferenceAt(
            this.runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.FUNCTION_PROGRAM_CACHE),
            cache.heapAddress);
    };

    NativeInterpreter.prototype.setPropertyOperations = function (address) {
        var cell = this.runtime.heapRecords.vectorCell(this.stringSupportAddress,
            RuntimeSupportLayout.PROPERTY_OPERATIONS);
        if (address) this.runtime.valueCells.writeReferenceAt(cell, address);
        else this.runtime.writeHeapValue(cell, undefined);
    };

    NativeInterpreter.prototype.setArrayMethodFallback = function (name, helper) {
        var index = name === "push" ? RuntimeSupportLayout.ARRAY_PUSH_GENERIC :
                    name === "slice" ? RuntimeSupportLayout.ARRAY_SLICE_GENERIC : 0;
        if (!index) throw new Error("unknown generic array method: " + name);
        this.runtime.writeHeapValue(this.runtime.heapRecords.vectorCell(
            this.stringSupportAddress, index), helper);
    };

    NativeInterpreter.prototype.setEvalCompilers = function (
            directCompiler, indirectCompiler, functionCompiler) {
        this.runtime.valueCells.writeReferenceAt(
            this.runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.EVAL_COMPILER),
            directCompiler.heapAddress);
        this.runtime.valueCells.writeReferenceAt(
            this.runtime.heapRecords.vectorCell(
                this.stringSupportAddress,
                RuntimeSupportLayout.INDIRECT_EVAL_COMPILER),
            indirectCompiler.heapAddress);
        this.runtime.writeHeapValue(this.runtime.heapRecords.vectorCell(
            this.stringSupportAddress, RuntimeSupportLayout.FUNCTION_COMPILER),
            functionCompiler);
    };

    /* Reuse a derived host index only with a certificate that its entire
     * ownership domain stayed unchanged. This deliberately rejects uncertain
     * cases; allocation/retirement/collection retain the authoritative rebuild.
     * Retirements are explicitly linked, including private property backings. */
    NativeInterpreter.prototype.canRestoreBorrowedFreeIndex = function () {
        var heap = this.runtime.linearHeap;
        var records = this.runtime.heapRecords;
        return this.borrowedFreeBlocks !== null &&
            heap.freeBlockCount() === 0 && heap.bump === this.borrowedFreeBump &&
            records.engineHeapBump(this.stateAddress) === this.borrowedFreeBump &&
            records.engineNativeTailBump(this.stateAddress) === this.borrowedFreeBump &&
            records.engineNativeRegionActive(this.stateAddress) === 0 &&
            records.engineNativeFreeRegion(this.stateAddress) === this.borrowedFreeHead &&
            records.engineNativeRetiredRegion(this.stateAddress) === 0 &&
            records.engineFreeFrame(this.stateAddress) === this.borrowedFrameHead &&
            records.engineGCCollections(this.stateAddress) === this.borrowedFreeCollections;
    };

    /* Transfer every reusable span back to the portable allocator. With a
     * pending collection, discard derived indexes and rebuild only after
     * sweep; otherwise restore a certified index or reconstruct it. */
    NativeInterpreter.prototype.prepareExternalBufferAllocation = function (length) {
        var records = this.runtime.heapRecords, state = this.stateAddress;
        var used = records.engineExternalBufferBytes(state);
        var maximum = this.runtime.linearHeap.maximumAllocationLimit;
        if (length > records.engineExternalBufferThreshold(state) - used) {
            this.runtime.collect();
            used = records.engineExternalBufferBytes(state);
            if (length > maximum - used) throw new RangeError("external buffer budget exhausted");
            var headroom = Math.max(length, LARGE_BUFFER_BYTES, Math.floor(used / 2));
            records.setEngineExternalBufferThreshold(state,
                headroom > maximum - used ? maximum : used + headroom);
        }
    };

    NativeInterpreter.prototype.releaseAllocatorOwnership =
            function (deferIndexRebuild) {
        var records = this.runtime.heapRecords;
        var heap = this.runtime.linearHeap;
        if (this.nativeFreeRegionsOwned) {
            var restoreBorrowedIndex = !deferIndexRebuild &&
                this.canRestoreBorrowedFreeIndex();
            var borrowedBlocks = this.borrowedFreeBlocks;
            var recoverTrackedIndex = !deferIndexRebuild && !restoreBorrowedIndex &&
                records.engineGCCollections(this.stateAddress) === this.borrowedFreeCollections;
            var tailBump = records.engineNativeTailBump(this.stateAddress);
            if (tailBump > heap.bump) heap.bump = tailBump;
            var freeRegion = records.engineNativeFreeRegion(
                this.stateAddress);
            if (!recoverTrackedIndex) this.runtime.heapSweeper.clearFreeRegionLinks(freeRegion);
            var retiredRegion = records.engineNativeRetiredRegion(
                this.stateAddress);
            if (!recoverTrackedIndex) this.runtime.heapSweeper.clearFreeRegionLinks(retiredRegion);
            var remainderRegion = 0;
            if (records.engineNativeRegionActive(this.stateAddress)) {
                var regionBump = records.engineHeapBump(this.stateAddress);
                var regionEnd = records.engineNativeRegionEnd(
                    this.stateAddress);
                var regionBytes = regionEnd - regionBump;
                if (regionBytes >= FREE_RECORD_HEADER_BYTES) {
                    heap.publishFreeRegion(regionBump, regionBytes, 0);
                    remainderRegion = regionBump;
                }
            }
            records.setEngineNativeAllocator(
                this.stateAddress, 0, 0, heap.bump, heap.allocationLimit, 0,
                0);
            this.nativeFreeRegionsOwned = false;
            this.borrowedFreeBlocks = null;
            heap.freeBlocksAreMaxHeap = false;
            /* Reconstruct the reusable index from record boundaries at the
             * ownership transition.  Native execution may split one arena
             * into allocated prefixes and several retired suffixes; the
             * record graph is authoritative and avoids carrying a stale or
             * overlapping range into host allocation. */
            if (deferIndexRebuild) heap.setFreeBlocks([]);
            else if (restoreBorrowedIndex) {
                heap.setFreeBlocks(borrowedBlocks);
                heap.freeBlocksAreMaxHeap = this.borrowedFreeBlocksAreMaxHeap;
                this.freeIndexReuseCount++;
            } else if (recoverTrackedIndex) {
                this.runtime.heapSweeper.recoverTrackedFreeBlocks(freeRegion, retiredRegion, remainderRegion);
            } else {
                var rebuildStarted = this.runtime.profileOpcodeCounts ?
                    new Date().getTime() : 0;
                this.runtime.rebuildFreeBlockIndex();
                this.freeIndexRebuildCount++;
                if (rebuildStarted) this.freeIndexRebuildElapsedMs +=
                    new Date().getTime() - rebuildStarted;
            }
        } else {
            records.setEngineNativeAllocator(
                this.stateAddress, 0, 0, heap.bump, heap.allocationLimit, 0, 0);
        }
    };

    NativeInterpreter.prototype.reconcileAllocatorAfterNativeCollection = function () {
        var heap = this.runtime.linearHeap;
        /* A caller that removed the native allocation provider needs a real
         * portable index. Otherwise all allocations still enter the owner;
         * reservePortableRecord releases/rebuilds on a failed native reserve. */
        if (heap.recordAllocationProvider !== this) {
            this.releaseAllocatorOwnership();
            return;
        }
        heap.setFreeBlocks([]);
        this.borrowedFreeBlocks = null;
        this.runtime.heapSweeper.invalidateFreeIndexScratch(true);
        this.allocatorObservedCollections =
            this.runtime.heapRecords.engineGCCollections(this.stateAddress);
        /* Keep borrowedFreeCollections unchanged: a later real ownership
         * release must not restore or trust an index from before collection. */
    };

    NativeInterpreter.prototype.acquireAllocatorOwnership = function () {
        if (this.nativeFreeRegionsOwned) return;
        var acquireStarted = this.runtime.profileOpcodeCounts ?
            new Date().getTime() : 0;
        var heap = this.runtime.linearHeap;
        var nativeHead = 0;
        var nativeRegions = [];
        var smallHead = 0;
        var index = 0;
        if (this.runtime.verifyNativeHeap) this.runtime.heapSweeper.verifyFreeIndexScratch();
        var handoff = this.runtime.heapSweeper.acquireFreeRegions(
            MIN_NATIVE_ALLOCATION_REGION_BYTES);
        if (handoff) {
            nativeHead = handoff.largeHead;
            smallHead = handoff.smallHead;
        }
        /* A runtime without collector scratch storage retains the ordinary
         * implementation. Both paths have identical ordering and ownership. */
        if (!handoff) heap.materializeFreeBlocks();
        while (!handoff && index < heap.freeBlocks.length) {
            var address = heap.freeBlocks[index++];
            var size = heap.freeRecordSize(address);
            if (size >= MIN_NATIVE_ALLOCATION_REGION_BYTES) {
                nativeRegions.push({address: address, size: size});
            } else {
                heap.setFreeRecordNext(address, smallHead);
                smallHead = address;
            }
        }
        /* A native collection may coalesce records. Remove every old index
         * address from the host allocator, including small blocks which
         * native allocation ignores. The borrowed copy is dormant: only an
         * unchanged-domain certificate permits reuse on return. All other
         * handoffs reconstruct the index from authoritative headers. */
        /* Sorting consumed a deferred vector in place. There is no dormant
         * array to restore in that case: release recovers the tracked region
         * chains instead of pretending an empty mirror is a complete index. */
        this.borrowedFreeBlocks = handoff && handoff.consumedDeferred ? null : heap.freeBlocks;
        this.borrowedFreeBlocksAreMaxHeap = heap.freeBlocksAreMaxHeap;
        this.borrowedFreeBump = heap.bump;
        this.borrowedFrameHead = this.runtime.heapRecords.engineFreeFrame(this.stateAddress);
        this.borrowedFreeCollections = this.runtime.heapRecords.engineGCCollections(this.stateAddress);
        this.allocatorObservedCollections = this.borrowedFreeCollections;
        heap.setFreeBlocks([]);
        heap.freeBlocksAreMaxHeap = false;
        /* Canonicalize ownership-transfer order across hosts. Native size
         * bins do not require a sorted region chain, but deterministic ties
         * keep equivalent rebuilds independent of host sorting stability. */
        nativeRegions.sort(function (left, right) {
            /* ES5 does not require a stable sort. Equal-sized regions must
             * have an explicit order across hosts, or logically equivalent
             * allocations acquire different identities in rebuilt images. */
            return left.size - right.size || left.address - right.address;
        });
        index = 0;
        while (index < nativeRegions.length) {
            address = nativeRegions[index++].address;
            heap.setFreeRecordNext(address, nativeHead);
            nativeHead = address;
        }
        this.runtime.heapRecords.setEngineNativeFreeRegion(
            this.stateAddress, nativeHead);
        this.runtime.heapRecords.setEngineNativeRetiredRegion(this.stateAddress, smallHead);
        this.borrowedFreeHead = nativeHead;
        this.nativeFreeRegionsOwned = true;
        this.allocatorAcquireCount++;
        if (acquireStarted) this.allocatorAcquireElapsedMs +=
            new Date().getTime() - acquireStarted;
    };

    NativeInterpreter.prototype.prepareSemanticFallback = function (opcode) {
        /* Portable constructors reserve through the same engine-owned
         * allocator while it owns the free spans. Calls may re-enter it: run
         * republishes the tail before entry, so no wrapper-owned arena or
         * per-execution cursor has to survive a callback. */
        if (this.nativeFreeRegionsOwned ||
                opcode === Bytecode.CALL || opcode === Bytecode.CALL_EVAL || opcode === Bytecode.CONSTRUCT) {
            return false;
        }
        return this.needsLogicalHeapGrowth();
    };

    NativeInterpreter.prototype.reserveRecordSpan = function (bytes) {
        return this.reservePortableRecord(0, 0, 0, 0, 0, bytes);
    };

    NativeInterpreter.prototype.allocateRecordWords = function (type, size, word0, word1, word2, word3) {
        return this.reservePortableRecord(-type, size, word0, word1, word2, word3);
    };

    /* One service owns allocator publication and failure handoff for both
     * span reservation (request zero) and initialized records (-record type).
     * The native entry never collects or changes execution/frame state here. */
    NativeInterpreter.prototype.reservePortableRecord = function (request, size, word0, word1, word2, word3) {
        if (!this.nativeFreeRegionsOwned) return 0;
        var heap = this.runtime.linearHeap;
        var records = this.runtime.heapRecords;
        records.setEngineNativeTailBounds(this.stateAddress,
            heap.bump, heap.allocationLimit);
        if (!records.engineNativeRegionActive(this.stateAddress)) {
            records.setEngineHeapBounds(this.stateAddress,
                heap.bump, heap.allocationLimit);
        }
        var nativeEntry = this.nativeResult.callI32 || this.nativeResult.fn;
        var address = nativeEntry ? nativeEntry(
            heap.memory.nativeAddress(0), request, size, word0, word1, word2, word3,
            this.statePayload) : this.js.fn(
            heap.memory, 0, request, size, word0, word1, word2, word3, this.statePayload);
        var tail = records.engineNativeTailBump(this.stateAddress);
        if (tail > heap.bump) heap.bump = tail;
        if (!address) {
            /* Reservation cannot collect while a constructor is incomplete.
             * Return ownership to the ordinary allocator for growth; the
             * next safe point remains responsible for collection. */
            this.releaseAllocatorOwnership();
        }
        return address;
    };

    NativeInterpreter.prototype.needsLogicalHeapGrowth = function () {
        var heap = this.runtime.linearHeap;
        return heap.bump + MIN_NATIVE_ALLOCATION_REGION_BYTES >
                   heap.allocationLimit &&
               this.runtime.largestReusableBlockSize() <
                   MIN_NATIVE_ALLOCATION_REGION_BYTES;
    };

    /* Called only after collection and a failed retry of the same native
     * instruction. Recovery must use its actual reservation request, not
     * the minimum arena size: a useful small free block does not mean a
     * larger transaction can fit. Keep operands on the guest heap while
     * granting pressure headroom or growing the existing reservation's
     * logical limit. No references move and allocator ownership is unchanged.
     * Return true only on progress, so an unsatisfiable request cannot spin. */
    NativeInterpreter.prototype.recoverAllocationHeadroom = function () {
        var heap = this.runtime.linearHeap;
        var bytes = this.runtime.heapRecords.engineAllocationRequestBytes(this.stateAddress);
        if (bytes < RecordLayout.HEAP_HEADER_BYTES ||
                (bytes & RecordLayout.RECORD_ALIGNMENT_MASK) !== 0 ||
                bytes > heap.maximumAllocationLimit - heap.bump) return false;
        var required = heap.bump + bytes;
        var previousLimit = heap.allocationLimit;
        var previousPressure = this.runtime.gcHeapPressureBump;
        if (required <= previousLimit && required <= previousPressure) return false;
        if (!heap.growToFit(required)) return false;
        this.runtime.resetHeapPressureBump(required);
        return heap.allocationLimit > previousLimit ||
            this.runtime.gcHeapPressureBump > previousPressure;
    };

    /* Execution owns the returned frame until its result has been consumed.
     * Unpublish that ownership before storage is reclaimed; another context
     * may collect before the next native invocation replaces this root. */
    NativeInterpreter.prototype.releaseFrameRoot = function (frame) {
        var records = this.runtime.heapRecords;
        if (records.engineCurrentFrame(this.stateAddress) === frame) {
            records.setEngineCurrentFrame(this.stateAddress, records.frameCaller(frame));
        }
    };

    /* One collection boundary owns allocator handoff, cached-frame
     * retirement and invalidation of untraced property-cache hints. No guest
     * allocation may occur between this preparation and the collector. */
    NativeInterpreter.prototype.prepareForCollection = function () {
        this.releaseAllocatorOwnership(true);
        var records = this.runtime.heapRecords;
        var heap = this.runtime.linearHeap;
        var frame = records.engineFreeFrame(this.stateAddress);
        records.setEngineFreeFrame(this.stateAddress, 0);
        while (frame) {
            var next = records.cachedFrameNext(frame);
            heap.setFreeRecordFlags(frame, 0);
            frame = next;
        }
        records.clearEnginePropertyCache(this.stateAddress);
    };

    /* Retain the low-level caller signature; program/context are compatibility
     * metadata only. Public results are snapshots which callers may retain. */
    NativeInterpreter.prototype.run = function (frame, program, budget, context) {
        return this.describeRunResult(this.runFrame(frame, budget));
    };

    /* Scheduler entry leaves its result in the authoritative engine record.
     * A budget continuation needs its scalar exit/count/frame, not another
     * object mirroring fields which the next entry will immediately replace. */
    NativeInterpreter.prototype.runFrame = function (frame, budget) {
        var runStarted = this.runtime.profileOpcodeCounts ?
            new Date().getTime() : 0;
        var records = this.runtime.heapRecords;
        /* Publish before entry-side allocation or root inspection. During
         * the native-running lease this is the authoritative continuation. */
        records.setEngineCurrentFrame(this.stateAddress, frame);
        var arrayLengthKey = this.runtime.internStringAddress("length");
        var arrayPrototype = this.runtime.arrayPrototype ?
            this.runtime.arrayPrototype.heapAddress : 0;
        var heap = this.runtime.linearHeap;
        var tailBump = heap.bump;
        var tailLimit = heap.allocationLimit;
        /* Transfer reusable records as one ownership domain.  An internal
         * native collection rebuilds this same list; leaving any of those
         * addresses in the host free-block index would let the two allocators
         * hand out overlapping storage. */
        if (!this.nativeFreeRegionsOwned) this.acquireAllocatorOwnership();
        if (tailLimit > this.runtime.gcHeapPressureBump) {
            /* Stop the native bump allocator at the collection-pressure
             * boundary. It will publish its frame and return an allocation
             * exit, allowing the ordinary collector to reclaim dead records
             * before the logical heap is grown. A genuinely live heap can
             * still grow through the normal post-collection allocation path. */
            tailLimit = this.runtime.gcHeapPressureBump;
            if (tailLimit < tailBump) {
                tailLimit = tailBump;
            }
        }
        records.setEngineNativeTailBounds(
            this.stateAddress, tailBump, tailLimit);
        if (!records.engineNativeRegionActive(this.stateAddress)) {
            records.setEngineHeapBounds(this.stateAddress,
                                        tailBump, tailLimit);
        }
        var heapBase = this.runtime.linearHeap.memory.nativeAddress(0);
        var nativeStarted = this.runtime.profileOpcodeCounts ?
            new Date().getTime() : 0;
        var nativeEntry = this.nativeResult.callI32 || this.nativeResult.fn;
        var reason = nativeEntry ? nativeEntry(
            heapBase, frame, this.platformServicesAddress,
            arrayLengthKey, arrayPrototype,
            this.stringSupportAddress, budget, this.statePayload) : this.js.fn(
            this.runtime.linearHeap.memory, 0, frame,
            this.platformServicesAddress,
            arrayLengthKey, arrayPrototype, this.stringSupportAddress, budget,
            this.statePayload);
        if (nativeStarted) {
            this.nativeElapsedMs += new Date().getTime() - nativeStarted;
        }
        var nativeHeapBump = records.engineHeapBump(this.stateAddress);
        var nativeTailBump = records.engineNativeTailBump(this.stateAddress);
        var nativeTailLimit = records.engineNativeTailLimit(this.stateAddress);
        /* Native GC can grant adaptive headroom or grow the logical limit.
         * Preserve that decision across semantic calls. Reinstalling the old
         * portable pressure bound on every entry otherwise makes a mostly
         * live heap collect repeatedly at the same exhausted boundary. */
        if (nativeTailLimit > heap.allocationLimit && !heap.growToFit(nativeTailLimit)) {
            throw new RangeError("native heap growth exceeds the runtime reservation");
        }
        if (nativeTailLimit > this.runtime.gcHeapPressureBump) {
            this.runtime.resetHeapPressureBump(nativeTailLimit);
        }
        if (!records.engineNativeRegionActive(this.stateAddress) &&
            nativeHeapBump > heap.bump) {
            heap.bump = nativeHeapBump;
            this.runtime.noteNativeHeapBump(nativeHeapBump);
        }
        if (nativeTailBump > heap.bump) {
            heap.bump = nativeTailBump;
            this.runtime.noteNativeHeapBump(nativeTailBump);
        }
        if (this.runtime.verifyNativeHeap) records.verifyNativeFreeIndex(this.stateAddress);
        /* Collection invalidates portable mirrors, not the native allocator's
         * ownership. Reconcile immediately without exporting and then
         * re-importing every free span between native execution slices. */
        if (this.nativeFreeRegionsOwned && records.engineGCCollections(this.stateAddress) !==
                this.allocatorObservedCollections) {
            this.reconcileAllocatorAfterNativeCollection();
        }
        if (this.runtime.verifyNativeHeap) {
            heap.visitRecords(function () {});
        }
        var instructionCount = records.engineInstructionCount(this.stateAddress);
        this.runCount++;
        this.instructionCount += instructionCount;
        if (this.runtime.profileOpcodeCounts &&
            this.instructionCount >= this.nextInstructionProfileReport) {
            this.reportProfile();
            while (this.instructionCount >= this.nextInstructionProfileReport) {
                this.nextInstructionProfileReport += 25000000;
            }
        }
        if (reason === Exit.UNSUPPORTED) {
            var allocationOpcode = records.engineResultCell(this.stateAddress);
            var allocationExit =
                records.engineAllocationFailed(this.stateAddress) !== 0;
            if (allocationExit) reason = Exit.ALLOCATION;
            if (allocationExit) {
                this.allocationExitCount++;
                this.allocationOpcodeCounts[allocationOpcode] =
                    (this.allocationOpcodeCounts[allocationOpcode] || 0) + 1;
                if (this.runtime.profileOpcodeCounts &&
                    this.allocationExitCount <= 100) {
                    var allocationExitLine =
                        "native guest allocation exit " +
                        this.allocationExitCount + ": " +
                        (Bytecode.NAMES[allocationOpcode] || allocationOpcode) +
                        " request=" + records.engineAllocationRequestBytes(this.stateAddress) +
                        " pc=" + records.enginePC(this.stateAddress) +
                        " frame=" + records.engineCurrentFrame(this.stateAddress);
                    if (typeof print === "function") print(allocationExitLine);
                    else if (typeof console !== "undefined" && console.log) {
                        console.log(allocationExitLine);
                    }
                }
            }
        }
        if (reason === Exit.UNSUPPORTED) {
            this.unsupportedExitCount++;
            var unsupportedOpcode = records.engineResultCell(this.stateAddress);
            this.unsupportedOpcodeCounts[unsupportedOpcode] =
                (this.unsupportedOpcodeCounts[unsupportedOpcode] || 0) + 1;
            if (this.runtime.profileOpcodeCounts) {
                this.noteUnsupportedLocation(
                    records.engineCurrentFrame(this.stateAddress),
                    records.enginePC(this.stateAddress), unsupportedOpcode);
            }
            var callRejectReason = records.engineCallRejectReason(
                this.stateAddress);
            if ((unsupportedOpcode === Bytecode.CALL || unsupportedOpcode === Bytecode.CALL_EVAL) && callRejectReason) {
                this.callRejectCounts[callRejectReason] =
                    (this.callRejectCounts[callRejectReason] || 0) + 1;
            }
            if (this.runtime.profileOpcodeCounts &&
                this.unsupportedExitCount % 1000 === 0) {
                this.reportProfile();
            }
        }
        if (runStarted) this.runElapsedMs += new Date().getTime() - runStarted;
        return reason;
    };

    NativeInterpreter.prototype.describeRunResult = function (reason) {
        var records = this.runtime.heapRecords;
        return {reason: reason,
                frame: records.engineCurrentFrame(this.stateAddress),
                pc: records.enginePC(this.stateAddress),
                resultCell: records.engineResultCell(this.stateAddress),
                opcode: reason === Exit.UNSUPPORTED ||
                        reason === Exit.ALLOCATION ?
                    records.engineResultCell(this.stateAddress) : 0,
                instructions: records.engineInstructionCount(this.stateAddress),
                backend: this.nativeResult.fn ? "i386" : "js"};
    };

    NativeInterpreter.prototype.writeStandaloneSnapshot = function (
            path, execution, expectedProgramPath, options) {
        var backend = new X86Backend({captureAssembly: false});
        return backend.writeStandaloneSnapshot(path, this.nativeResult,
            this.runtime, execution, expectedProgramPath,
            this.snapshotMetadata, options);
    };

    NativeInterpreter.prototype.reportProfile = function () {
        var executionParts = [];
        var executedOpcode = 1;
        while (executedOpcode < Bytecode.NAMES.length) {
            var executedCount = this.runtime.heapRecords.engineOpcodeCount(
                this.stateAddress, executedOpcode);
            if (executedCount) {
                executionParts.push((Bytecode.NAMES[executedOpcode] ||
                    executedOpcode) + "=" + executedCount);
            }
            executedOpcode++;
        }
        if (executionParts.length) {
            var executionLine = "native guest executed opcodes: " +
                                executionParts.join(" ");
            if (typeof print === "function") print(executionLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(executionLine);
            }
        }
        var allocationParts = [];
        var allocationOpcode = 0;
        while (allocationOpcode < this.allocationOpcodeCounts.length) {
            if (this.allocationOpcodeCounts[allocationOpcode]) {
                allocationParts.push((Bytecode.NAMES[allocationOpcode] ||
                    allocationOpcode) + "=" +
                    this.allocationOpcodeCounts[allocationOpcode]);
            }
            allocationOpcode++;
        }
        if (allocationParts.length) {
            var allocationLine = "native guest allocation exits: " +
                                 allocationParts.join(" ");
            if (typeof print === "function") print(allocationLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(allocationLine);
            }
        }
        var parts = [];
        var opcode = 1;
        while (opcode < this.unsupportedOpcodeCounts.length) {
            if (this.unsupportedOpcodeCounts[opcode]) {
                parts.push((Bytecode.NAMES[opcode] || opcode) + "=" +
                           this.unsupportedOpcodeCounts[opcode]);
            }
            opcode++;
        }
        var line = "native guest profile: bytecodes=" + this.instructionCount +
                   " exits=" + this.unsupportedExitCount +
                   " nativeMs=" + this.nativeElapsedMs +
                   " entryMs=" + this.runElapsedMs +
                   " sync=" + this.synchronizationCount + "/" +
                   this.synchronizationElapsedMs + "ms" +
                   " allocationExits=" + this.allocationExitCount +
                   " runs=" + this.runCount + " " +
                   parts.join(" ");
        if (typeof print === "function") print(line);
        else if (typeof console !== "undefined" && console.log) console.log(line);
        var records = this.runtime.heapRecords;
        var allocationSearch = this.runtime.linearHeap.allocationSearchProfile;
        if (allocationSearch) {
            line = "host allocator search: allocations=" + allocationSearch.allocations +
                " candidates=" + allocationSearch.candidates +
                " misses=" + allocationSearch.misses +
                " maximumCandidates=" + allocationSearch.maximumCandidates;
            if (typeof print === "function") print(line);
            else if (typeof console !== "undefined" && console.log) console.log(line);
        }
        line = "native allocator index handoffs: reused=" + this.freeIndexReuseCount +
            " rebuilt=" + this.freeIndexRebuildCount +
            " rebuildMs=" + this.freeIndexRebuildElapsedMs +
            " acquired=" + this.allocatorAcquireCount +
            " acquireMs=" + this.allocatorAcquireElapsedMs +
            " scratchReused=" + this.runtime.heapSweeper.freeIndexScratchReuseCount;
        if (typeof print === "function") print(line);
        else if (typeof console !== "undefined" && console.log) console.log(line);
        line = "native guest GC: collections=" +
               records.engineGCCollections(this.stateAddress) +
               " liveBytes=" + records.engineGCLiveBytes(this.stateAddress) +
               " lastMarkUs=" +
               records.engineGCMarkMicroseconds(this.stateAddress) +
               " lastSweepUs=" +
               records.engineGCSweepMicroseconds(this.stateAddress) +
               " lastIndexUs=" +
               records.engineGCIndexMicroseconds(this.stateAddress) +
               " totalUs=" +
               records.engineGCTotalMicroseconds(this.stateAddress) +
               " maximumPauseUs=" +
               records.engineGCMaximumPauseMicroseconds(this.stateAddress);
        if (typeof print === "function") print(line);
        else if (typeof console !== "undefined" && console.log) console.log(line);
        var heap = this.runtime.linearHeap;
        line = "native guest heap: bump=" + heap.bump + " limit=" +
               heap.allocationLimit + " maximum=" +
               heap.maximumAllocationLimit + " nextPressure=" +
               this.runtime.gcHeapPressureBump + " growths=" +
               heap.growthCount + " collections=" +
               this.runtime.collectionCount;
        if (typeof print === "function") print(line);
        else if (typeof console !== "undefined" && console.log) console.log(line);
        var locationEntries = [];
        var locationKey;
        for (locationKey in this.unsupportedLocationCounts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.unsupportedLocationCounts, locationKey)) {
                locationEntries.push({name: locationKey,
                    count: this.unsupportedLocationCounts[locationKey]});
            }
        }
        locationEntries.sort(function (left, right) {
            return right.count - left.count;
        });
        var locationParts = [];
        var locationIndex = 0;
        while (locationIndex < locationEntries.length && locationIndex < 12) {
            locationParts.push(locationEntries[locationIndex].name + "=" +
                               locationEntries[locationIndex].count);
            locationIndex++;
        }
        if (locationParts.length) {
            line = "native guest exit locations: " + locationParts.join(" ");
            if (typeof print === "function") print(line);
            else if (typeof console !== "undefined" && console.log) {
                console.log(line);
            }
        }
        var rejectParts = [];
        var rejectIndex = 1;
        while (rejectIndex < this.callRejectCounts.length) {
            if (this.callRejectCounts[rejectIndex]) {
                rejectParts.push(describeCallRejectReason(rejectIndex) + "=" +
                                 this.callRejectCounts[rejectIndex]);
            }
            rejectIndex++;
        }
        if (rejectParts.length) {
            line = "native guest call rejects: " + rejectParts.join(" ");
            if (typeof print === "function") print(line);
            else if (typeof console !== "undefined" && console.log) console.log(line);
        }
        var propertyParts = [];
        var propertyReason;
        for (propertyReason in this.propertyFallbackCounts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.propertyFallbackCounts, propertyReason)) {
                propertyParts.push(propertyReason + "=" +
                                   this.propertyFallbackCounts[propertyReason]);
            }
        }
        propertyParts.sort();
        if (propertyParts.length) {
            line = "native guest property rejects: " + propertyParts.join(" ");
            if (typeof print === "function") print(line);
            else if (typeof console !== "undefined" && console.log) {
                console.log(line);
            }
        }
        var callParts = [];
        var callName;
        for (callName in this.fallbackCallCounts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.fallbackCallCounts, callName)) {
                callParts.push(callName + "=" +
                               this.fallbackCallCounts[callName]);
            }
        }
        callParts.sort();
        var callLine = "native guest fallback calls: " + callParts.join(" ");
        if (typeof print === "function") print(callLine);
        else if (typeof console !== "undefined" && console.log) {
            console.log(callLine);
        }
        var layoutParts = [];
        for (callName in this.fallbackCallLayouts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.fallbackCallLayouts, callName)) {
                layoutParts.push(callName + "=" +
                                 this.fallbackCallLayouts[callName]);
            }
        }
        layoutParts.sort();
        if (layoutParts.length) {
            callLine = "native guest bytecode layouts: " +
                       layoutParts.join(" ");
            if (typeof print === "function") print(callLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(callLine);
            }
        }
        layoutParts = [];
        for (callName in this.fallbackCallArgumentLayouts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.fallbackCallArgumentLayouts, callName)) {
                layoutParts.push(callName + "=" +
                                 this.fallbackCallArgumentLayouts[callName]);
            }
        }
        layoutParts.sort();
        if (layoutParts.length) {
            callLine = "native guest fallback argument kinds: " +
                       layoutParts.join(" ");
            if (typeof print === "function") print(callLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(callLine);
            }
        }
        layoutParts = [];
        for (callName in this.fallbackCallHeapLayouts) {
            if (Object.prototype.hasOwnProperty.call(
                    this.fallbackCallHeapLayouts, callName)) {
                layoutParts.push(callName + "=" +
                                 this.fallbackCallHeapLayouts[callName]);
            }
        }
        layoutParts.sort();
        if (layoutParts.length) {
            callLine = "native guest fallback heap layouts: " +
                       layoutParts.join(" ");
            if (typeof print === "function") print(callLine);
            else if (typeof console !== "undefined" && console.log) {
                console.log(callLine);
            }
        }
    };

    NativeInterpreter.prototype.noteUnsupportedLocation = function (
            frameAddress, pc, opcode) {
        var records = this.runtime.heapRecords;
        var programAddress = records.frameProgram(frameAddress);
        var program = this.runtime.programMetadata["$" + programAddress];
        if (!program) return;
        var location = sourceLocation(program, pc);
        var name = Bytecode.NAMES[opcode] || String(opcode);
        var filename = location.filename;
        var line = location.line;
        var column = location.column;
        var detail = "";
        if (opcode === Bytecode.ADD || opcode === Bytecode.GET_PROPERTY) {
            var leftRegister = program.code[pc + 2];
            var rightRegister = program.code[pc + 3];
            var leftCell = records.frameRegisterCell(frameAddress, leftRegister);
            var rightCell = records.frameRegisterCell(frameAddress, rightRegister);
            detail = "[tags:" + this.runtime.valueCells.tagAt(leftCell) + "," +
                     this.runtime.valueCells.tagAt(rightCell) + "]";
        }
        var key = name + "@" + filename + ":" + line + ":" + column + detail;
        this.unsupportedLocationCounts[key] =
            (this.unsupportedLocationCounts[key] || 0) + 1;
    };

    NativeInterpreter.prototype.notePropertyFallback = function (frame, pc) {
        var code = frame.code;
        var object = frame.registers[code[pc + 1]];
        var key = frame.registers[code[pc + 2]];
        var reason;
        if (!object || object.guestType !== "array") {
            reason = "target-" + (object && object.guestType ?
                                  object.guestType : typeof object);
            reason += "@" + (frame.program.name || "<anonymous>");
            if (typeof key === "string" && key.length < 24) {
                reason += ":" + key;
            } else {
                reason += ":key-" + typeof key;
            }
        } else if (typeof key !== "number") {
            reason = "key-" + typeof key;
        } else if (key < 0 || key !== Math.floor(key)) {
            reason = "non-index-number";
        } else {
            var vector = this.runtime.heapRecords.arrayElements(
                object.heapAddress);
            var capacity = this.runtime.heapRecords.vectorCapacity(vector);
            reason = key >= capacity ? "array-capacity" : "array-other";
        }
        this.propertyFallbackCounts[reason] =
            (this.propertyFallbackCounts[reason] || 0) + 1;
    };

    NativeInterpreter.prototype.noteConstantPropertyFallback = function (
            frame, pc) {
        var code = frame.code;
        var object = frame.registers[code[pc + 2]];
        var key = frame.constants[code[pc + 3]];
        var objectKind = object && object.guestType ? object.guestType :
                         typeof object;
        var reason = "get-" + objectKind + "@" +
                     (frame.program.name || "<anonymous>");
        if (typeof key === "string" && key.length < 32) reason += ":" + key;
        this.propertyFallbackCounts[reason] =
            (this.propertyFallbackCounts[reason] || 0) + 1;
    };

    NativeInterpreter.prototype.noteFallbackCall = function (
            callable, args, frame, pc, transition) {
        var name = callable && callable.name || "<anonymous>";
        if (!transition) transition = "native-fallback-call";
        this.runtime.logHostCallTransition(
            transition, callable, undefined, args, frame, pc);
        this.fallbackCallCounts[name] =
            (this.fallbackCallCounts[name] || 0) + 1;
        if (callable && callable.guestType === "bytecodeFunction") {
            var programAddress = this.runtime.heapRecords.functionMetadata(
                callable.heapAddress);
            var bindingRegisters = this.runtime.heapRecords.programBindingRegisters(
                programAddress);
            this.fallbackCallLayouts[name] =
                (bindingRegisters ? "heap-registers" : "heap-environment") +
                "/" + (callable.program && callable.program.bindingRegisters ?
                         "host-registers" : "host-environment");
        }
        if (args && args.length) {
            var kinds = [];
            var index = 0;
            while (index < args.length) {
                var value = args[index++];
                var kind = value && value.guestType ? value.guestType :
                           value === null ? "null" : typeof value;
                if (kind === "number") {
                    if (value === (value | 0)) kind = "number-int32";
                    else if (value >= 0 && value <= 4294967295 &&
                             value === Math.floor(value)) {
                        kind = "number-uint32";
                    } else kind = "number-double";
                }
                kinds.push(kind);
            }
            var signature = kinds.join(",");
            var key = name + "(" + signature + ")";
            this.fallbackCallArgumentLayouts[key] =
                (this.fallbackCallArgumentLayouts[key] || 0) + 1;
        }
        if (frame && frame.heapAddress && (frame.code[pc] === Bytecode.CALL || frame.code[pc] === Bytecode.CALL_EVAL)) {
            var records = this.runtime.heapRecords;
            var programAddress = records.frameProgram(frame.heapAddress);
            var constants = records.executionProgramConstants(programAddress);
            var argumentListCell = records.vectorCellWithinLength(
                constants, frame.code[pc + 4]);
            var packedArguments = this.runtime.valueCells.tagAt(argumentListCell) === ValueCells.Tags.REFERENCE ?
                this.runtime.valueCells.referenceAddressAt(argumentListCell) : 0;
            if (packedArguments && this.runtime.linearHeap.recordType(packedArguments) !==
                    HeapRecords.KernelConstants.HEAP_TYPE_INTEGER_VECTOR) packedArguments = 0;
            var argumentList = packedArguments ? null : this.runtime.readHeapValue(argumentListCell);
            if (packedArguments || (argumentList && argumentList.guestType === "array")) {
                var vector = packedArguments || records.arrayElements(argumentList.heapAddress);
                var count = packedArguments ? records.integerVectorLength(vector) : records.vectorLength(vector);
                var heapKinds = [];
                var argumentIndex = 0;
                while (argumentIndex < count) {
                    var descriptorCell = packedArguments ? 0 : records.vectorCellWithinLength(vector, argumentIndex);
                    var descriptorTag = packedArguments ? ValueCells.Tags.INT32 :
                        this.runtime.valueCells.tagAt(descriptorCell);
                    var descriptor = packedArguments ? records.integerVectorValue(vector, argumentIndex) :
                        this.runtime.readHeapValue(descriptorCell);
                    argumentIndex++;
                    var sourceTag = descriptorTag;
                    if (typeof descriptor === "number" && descriptor >= 0 &&
                        descriptor < records.frameRegisterCount(
                            frame.heapAddress)) {
                        sourceTag = this.runtime.valueCells.tagAt(
                            records.frameRegisterCell(
                                frame.heapAddress, descriptor));
                    }
                    heapKinds.push(descriptorTag + "/" + sourceTag);
                }
                key = name + "(" + heapKinds.join(",") + ")";
                this.fallbackCallHeapLayouts[key] =
                    (this.fallbackCallHeapLayouts[key] || 0) + 1;
            }
        }
    };

    NativeInterpreter.prototype.destroy = function () {
        this.runtime.linearHeap.setRecordAllocationProvider(null);
        if (this.nativeResult) this.nativeResult.destroy();
        this.nativeResult = null;
        this.js = null;
    };

    root.GuestVMNativeInterpreter = NativeInterpreter;
    if (typeof module !== "undefined" && module.exports) {
        module.exports = NativeInterpreter;
    }
}(this));
