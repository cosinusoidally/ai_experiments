(function (root) {
    var op = {
        CONST: 1,
        GET_GLOBAL: 2,
        SET_GLOBAL: 3,
        MOVE: 4,
        GET_PROPERTY: 5,
        SET_PROPERTY: 6,
        ADD: 7,
        SUBTRACT: 8,
        MULTIPLY: 9,
        DIVIDE: 10,
        REMAINDER: 11,
        STRICT_EQUAL: 12,
        EQUAL: 13,
        LESS: 14,
        LESS_EQUAL: 15,
        GREATER: 16,
        GREATER_EQUAL: 17,
        NOT: 18,
        NEGATE: 19,
        POSITIVE: 20,
        JUMP: 21,
        JUMP_IF_FALSE: 22,
        CALL: 23,
        RETURN: 24,
        MAKE_FUNCTION: 25,
        MAKE_OBJECT: 26,
        MAKE_ARRAY: 27,
        MAKE_REGEXP: 28,
        BIT_AND: 29,
        BIT_OR: 30,
        BIT_XOR: 31,
        SHIFT_LEFT: 32,
        SHIFT_RIGHT: 33,
        SHIFT_UNSIGNED_RIGHT: 34,
        THROW: 35,
        CONSTRUCT: 36,
        PUSH_CATCH: 37,
        POP_CATCH: 38,
        BIT_NOT: 39,
        TYPEOF: 40,
        DELETE_PROPERTY: 41,
        GET_KEYS: 42,
        GET_LOCAL: 43,
        SET_LOCAL: 44,
        GET_PROPERTY_CONST: 45,
        SET_PROPERTY_CONST: 46,
        DELETE_PROPERTY_CONST: 47,
        TYPEOF_GLOBAL: 48,
        IN: 49,
        INSTANCEOF: 50,
        GET_THIS: 51,
        DEFINE_GETTER: 52,
        DEFINE_SETTER: 53,
        ENTER_WITH: 54,
        LEAVE_WITH: 55,
        GET_NAME: 56,
        SET_NAME: 57,
        TYPEOF_NAME: 58,
        DELETE_NAME: 59,
        INVALID_ASSIGNMENT: 60,
        ADD_INT32: 61,
        SUBTRACT_INT32: 62,
        TO_INT32: 63,
        PUSH_CATCH_SCOPE: 64,
        DEFINE_DATA_PROPERTY: 65,
        CHECK_PROPERTY_BASE: 66,
        PREPARE_PROPERTY_KEY: 67,
        HAS_ENUMERATION_KEY: 68,
        GET_NAME_RECEIVER: 69,
        CALL_EVAL: 70
    };

    op.NAMES = [];
    var opcodeName;
    for (opcodeName in op) {
        if (opcodeName !== "NAMES" && typeof op[opcodeName] === "number") {
            op.NAMES[op[opcodeName]] = opcodeName;
        }
    }

    /* Shared instruction layout: consumers must not maintain their own opcode
     * width or destination lists. Operand zero is always the opcode itself. */
    op.WIDTHS = [];
    op.DESTINATION_OPERANDS = [];
    function layout(width, destination, instructions) {
        var index;
        for (index = 0; index < instructions.length; index++) {
            op.WIDTHS[instructions[index]] = width;
            op.DESTINATION_OPERANDS[instructions[index]] = destination;
        }
    }
    layout(1, 0, [op.POP_CATCH, op.LEAVE_WITH, op.INVALID_ASSIGNMENT]);
    layout(2, 0, [op.JUMP, op.RETURN, op.THROW, op.ENTER_WITH, op.CHECK_PROPERTY_BASE]);
    layout(2, 1, [op.MAKE_OBJECT, op.GET_THIS]);
    layout(3, 0, [op.SET_GLOBAL, op.SET_NAME, op.JUMP_IF_FALSE, op.PUSH_CATCH,
        op.PUSH_CATCH_SCOPE]);
    layout(3, 1, [op.CONST, op.GET_GLOBAL, op.MOVE, op.NOT, op.NEGATE,
        op.POSITIVE, op.MAKE_FUNCTION, op.MAKE_ARRAY, op.BIT_NOT, op.TYPEOF,
        op.TYPEOF_GLOBAL, op.GET_KEYS, op.GET_NAME, op.TYPEOF_NAME, op.DELETE_NAME,
        op.TO_INT32, op.GET_NAME_RECEIVER]);
    layout(4, 0, [op.SET_PROPERTY, op.SET_LOCAL, op.SET_PROPERTY_CONST,
        op.DEFINE_GETTER, op.DEFINE_SETTER, op.DEFINE_DATA_PROPERTY]);
    layout(4, 1, [op.GET_PROPERTY, op.GET_LOCAL, op.GET_PROPERTY_CONST,
        op.DELETE_PROPERTY_CONST, op.IN, op.INSTANCEOF, op.ADD, op.SUBTRACT,
        op.MULTIPLY, op.DIVIDE, op.REMAINDER, op.STRICT_EQUAL, op.EQUAL,
        op.LESS, op.LESS_EQUAL, op.GREATER, op.GREATER_EQUAL, op.BIT_AND,
        op.BIT_OR, op.BIT_XOR, op.SHIFT_LEFT, op.SHIFT_RIGHT,
        op.SHIFT_UNSIGNED_RIGHT, op.MAKE_REGEXP, op.DELETE_PROPERTY,
        op.ADD_INT32, op.SUBTRACT_INT32, op.PREPARE_PROPERTY_KEY, op.HAS_ENUMERATION_KEY]);
    layout(5, 1, [op.CALL, op.CALL_EVAL, op.CONSTRUCT]);

    /* Explicit register reads. Constant indices, lexical slots, jump targets
     * and CALL argument-vector indices are not register operands. CALL and
     * CONSTRUCT also read the registers listed in their constant vector. */
    op.SOURCE_OPERANDS = [];
    function inputs(positions, instructions) {
        var index;
        for (index = 0; index < instructions.length; index++) {
            op.SOURCE_OPERANDS[instructions[index]] = positions;
        }
    }
    inputs([], [op.CONST, op.GET_GLOBAL, op.GET_THIS, op.MAKE_FUNCTION,
        op.MAKE_OBJECT, op.MAKE_ARRAY, op.MAKE_REGEXP, op.GET_LOCAL,
        op.TYPEOF_GLOBAL, op.GET_NAME, op.TYPEOF_NAME, op.DELETE_NAME,
        op.JUMP, op.PUSH_CATCH, op.PUSH_CATCH_SCOPE, op.POP_CATCH,
        op.LEAVE_WITH, op.INVALID_ASSIGNMENT, op.GET_NAME_RECEIVER]);
    inputs([1], [op.RETURN, op.THROW, op.ENTER_WITH, op.JUMP_IF_FALSE, op.CHECK_PROPERTY_BASE]);
    inputs([2], [op.MOVE, op.NOT, op.NEGATE, op.POSITIVE, op.BIT_NOT,
        op.TYPEOF, op.GET_KEYS, op.TO_INT32, op.GET_PROPERTY_CONST,
        op.DELETE_PROPERTY_CONST, op.SET_GLOBAL, op.SET_NAME, op.CONSTRUCT]);
    inputs([2, 3], [op.GET_PROPERTY, op.DELETE_PROPERTY, op.ADD, op.SUBTRACT,
        op.MULTIPLY, op.DIVIDE, op.REMAINDER, op.STRICT_EQUAL, op.EQUAL,
        op.LESS, op.LESS_EQUAL, op.GREATER, op.GREATER_EQUAL,
        op.BIT_AND, op.BIT_OR, op.BIT_XOR, op.SHIFT_LEFT, op.SHIFT_RIGHT,
        op.SHIFT_UNSIGNED_RIGHT, op.IN, op.INSTANCEOF, op.ADD_INT32,
        op.SUBTRACT_INT32, op.CALL, op.CALL_EVAL, op.PREPARE_PROPERTY_KEY, op.HAS_ENUMERATION_KEY]);
    inputs([1, 2, 3], [op.SET_PROPERTY, op.DEFINE_GETTER, op.DEFINE_SETTER,
        op.DEFINE_DATA_PROPERTY]);
    inputs([1, 3], [op.SET_PROPERTY_CONST]);
    inputs([3], [op.SET_LOCAL]);

    /* Private execution-view layout. Canonical bytecode and public register
     * numbering remain unchanged. Initially predecode the value/storage
     * families; calls and their argument vectors keep canonical indices. */
    op.NATIVE_LAYOUT = {WIDTH: 0, REGISTER_MASK: 1, STRIDE: 2};
    op.NATIVE_REGISTER_MASKS = [];
    var offsetInstructions = [op.CONST, op.MOVE, op.GET_LOCAL, op.SET_LOCAL, op.GET_PROPERTY,
        op.TO_INT32, op.ADD_INT32, op.SUBTRACT_INT32,
        op.BIT_AND, op.BIT_OR, op.BIT_XOR, op.SHIFT_LEFT, op.SHIFT_RIGHT,
        op.SHIFT_UNSIGNED_RIGHT, op.BIT_NOT,
        op.ADD, op.SUBTRACT, op.MULTIPLY, op.DIVIDE, op.REMAINDER,
        op.STRICT_EQUAL, op.EQUAL, op.LESS, op.LESS_EQUAL, op.GREATER,
        op.GREATER_EQUAL, op.NOT, op.NEGATE, op.POSITIVE, op.JUMP_IF_FALSE];
    var offsetInstructionIndex, offsetOperandIndex;
    for (offsetInstructionIndex = 0; offsetInstructionIndex < offsetInstructions.length;
         offsetInstructionIndex++) {
        var offsetOpcode = offsetInstructions[offsetInstructionIndex];
        var registerMask = 0;
        var offsetSources = op.SOURCE_OPERANDS[offsetOpcode];
        for (offsetOperandIndex = 0; offsetOperandIndex < offsetSources.length;
             offsetOperandIndex++) registerMask |= 1 << offsetSources[offsetOperandIndex];
        if (op.DESTINATION_OPERANDS[offsetOpcode]) {
            registerMask |= 1 << op.DESTINATION_OPERANDS[offsetOpcode];
        }
        op.NATIVE_REGISTER_MASKS[offsetOpcode] = registerMask;
    }

    /* Compiler-owned integer streams. Public descriptors keep ordinary arrays
     * by default; self-hosted compilation can request compact word storage.
     * The builder's logical length is independent of its backing capacity. */
    var INITIAL_WORD_CAPACITY = 32;
    var MAX_WORKSPACE_WORDS = 4 * 1024 * 1024;
    /* Compiler-only tables must not demand a geometrically growing contiguous
     * tagged vector. Pages preserve indexed/sparse semantics while bounding
     * each allocation. Public descriptors still use ordinary arrays. */
    var TABLE_PAGE_SHIFT = 10;
    var TABLE_PAGE_SIZE = 1 << TABLE_PAGE_SHIFT;
    var TABLE_PAGE_MASK = TABLE_PAGE_SIZE - 1;
    function PagedTable(integerValues) {
        this.pages = [];
        this.length = 0;
        /* Private dense integer tables may use unboxed pages. Generic tables
         * retain normal sparse/undefined semantics and arbitrary values. */
        this.integerValues = !!integerValues;
    }
    PagedTable.prototype.get = function (index) {
        var page = this.pages[index >>> TABLE_PAGE_SHIFT];
        return page ? page[index & TABLE_PAGE_MASK] : undefined;
    };
    PagedTable.prototype.set = function (index, value) {
        var pageIndex = index >>> TABLE_PAGE_SHIFT;
        var page = this.pages[pageIndex];
        var offset = index & TABLE_PAGE_MASK;
        if (this.integerValues && typeof Int32Array === "function") {
            if (!page || offset >= page.length) {
                /* Most functions need only a few entries. A full page for
                 * every tiny table wasted far more than its integer data.
                 * Growth stays geometric and bounded by TABLE_PAGE_SIZE. */
                var capacity = page ? page.length : INITIAL_WORD_CAPACITY;
                while (capacity <= offset) capacity *= 2;
                var grown = new Int32Array(capacity);
                if (page) grown.set(page);
                page = this.pages[pageIndex] = grown;
            }
        } else if (!page) page = this.pages[pageIndex] = [];
        page[offset] = value;
        if (index >= this.length) this.length = index + 1;
    };
    PagedTable.prototype.push = function (value) {
        this.set(this.length, value);
        return this.length;
    };
    op.PagedTable = PagedTable;
    /* Compiler-owned statement boundaries, not a sparse array indexed by
     * every bytecode word. Pages bound allocations; adjacent instructions
     * share a location until a new boundary is recorded. Public descriptors
     * may still supply the historical sparse-array representation. */
    function SourceLocationTable() {
        this.compactLocations = true;
        this.positions = null;
        this.inlinePC = 0;
        this.inlineLine = 0;
        this.inlineColumn = 0;
        this.inlineFilename = null;
        this.length = 0;
    }
    SourceLocationTable.prototype.append = function (pc, location) {
        if (!location) return;
        var last = this.length - 1;
        /* Tiny programs commonly have only one boundary. Keep its scalar
         * data in the table itself, rather than allocating four page tables
         * and three typed pages. Spill once a second distinct row is needed. */
        if (!this.positions) {
            if (last >= 0) {
                if (this.inlineLine === location.line &&
                        this.inlineColumn === location.column &&
                        this.inlineFilename === location.filename) return;
                if (pc < this.inlinePC) throw new Error("source locations must be ordered");
            }
            if (last < 0 || pc === this.inlinePC) {
                this.inlinePC = pc;
                this.inlineLine = location.line;
                this.inlineColumn = location.column;
                this.inlineFilename = location.filename;
                this.length = 1;
                return;
            }
            this.positions = new PagedTable(true);
            this.lines = new PagedTable(true);
            this.columns = new PagedTable(true);
            this.filenames = new PagedTable();
            this.positions.push(this.inlinePC);
            this.lines.push(this.inlineLine);
            this.columns.push(this.inlineColumn);
            this.filenames.push(this.inlineFilename);
            this.inlineFilename = null;
        }
        if (last >= 0) {
            if (this.lines.get(last) === location.line &&
                    this.columns.get(last) === location.column &&
                    this.filenames.get(last) === location.filename) return;
            if (pc < this.positions.get(last)) {
                throw new Error("source locations must be ordered");
            }
            if (pc === this.positions.get(last)) {
                this.lines.set(last, location.line);
                this.columns.set(last, location.column);
                this.filenames.set(last, location.filename);
                return;
            }
        }
        this.positions.push(pc);
        this.lines.push(location.line);
        this.columns.push(location.column);
        this.filenames.push(location.filename);
        this.length++;
    };
    /* Location objects are API results, not persistent compiler roots. Keeping
     * AST location objects here pinned small records throughout a large
     * consuming compilation and prevented reclaimed AST spans coalescing. */
    SourceLocationTable.prototype.locationAt = function (index) {
        if (!this.positions) return {filename: this.inlineFilename,
            line: this.inlineLine, column: this.inlineColumn};
        return {filename: this.filenames.get(index), line: this.lines.get(index),
            column: this.columns.get(index)};
    };
    SourceLocationTable.prototype.positionAt = function (index) {
        return this.positions ? this.positions.get(index) : this.inlinePC;
    };
    op.SourceLocationTable = SourceLocationTable;
    op.recordSourceLocation = function (locations, pc, location) {
        if (!location) return;
        if (locations.compactLocations) locations.append(pc, location);
        else locations[pc] = location;
    };
    op.findSourceLocation = function (locations, pc) {
        if (!locations || pc < 0) return null;
        if (!locations.compactLocations) {
            while (pc >= 0) {
                var location = locations[pc--];
                if (location) return location;
            }
            return null;
        }
        var low = 0, high = locations.length;
        while (low < high) {
            var middle = (low + high) >>> 1;
            if (locations.positionAt(middle) <= pc) low = middle + 1;
            else high = middle;
        }
        return low ? locations.locationAt(low - 1) : null;
    };
    /* Monotonic instruction rewriting is linear in boundaries/words, rather
     * than performing a binary search for every instruction. */
    op.sourceLocationCursor = function (locations) {
        var next = 0, current = null;
        return function (pc) {
            if (!locations) return null;
            if (locations.compactLocations) {
                while (next < locations.length && locations.positionAt(next) <= pc) {
                    current = locations.locationAt(next++);
                }
            } else {
                while (next < locations.length && next <= pc) {
                    if (locations[next]) current = locations[next];
                    next++;
                }
            }
            return current;
        };
    };
    op.visitSourceLocations = function (locations, visitor) {
        if (!locations) return;
        var index = 0, previous = null;
        while (index < locations.length) {
            var pc = locations.compactLocations ? locations.positionAt(index) : index;
            var location = locations.compactLocations ? locations.locationAt(index) : locations[index];
            if (location && (!previous || previous.line !== location.line ||
                    previous.column !== location.column || previous.filename !== location.filename)) {
                visitor(pc, location);
                previous = location;
            }
            index++;
        }
    };
    op.tableGet = function (table, index) {
        return table.pages ? table.get(index) : table[index];
    };
    op.tableSet = function (table, index, value) {
        if (table.pages) table.set(index, value);
        else table[index] = value;
    };
    /* Compiler-owned immutable register lists share integer pages. A list is
     * identified by its constant index, not by an array object retained among
     * AST records. Materialize an ordinary array only at an API/adoption edge. */
    function ArgumentListTable() {
        this.offsets = new PagedTable(true);
        this.words = new PagedTable(true);
    }
    ArgumentListTable.prototype.append = function (constantIndex, registers) {
        this.offsets.set(constantIndex, this.words.length + 1);
        this.words.push(registers.length);
        for (var index = 0; index < registers.length; index++) this.words.push(registers[index]);
    };
    ArgumentListTable.prototype.get = function (constantIndex) {
        var encoded = this.offsets.get(constantIndex);
        if (!encoded) return null;
        var start = encoded - 1, length = this.words.get(start), result = [];
        for (var index = 0; index < length; index++) result.push(this.words.get(start + index + 1));
        return result;
    };
    ArgumentListTable.prototype.set = function (constantIndex, registers) {
        var start = this.offsets.get(constantIndex) - 1;
        if (start < 0 || this.words.get(start) !== registers.length) {
            throw new Error("argument-list rewrite changes its shape");
        }
        for (var index = 0; index < registers.length; index++) this.words.set(start + index + 1, registers[index]);
    };
    op.ArgumentListTable = ArgumentListTable;
    op.constantAt = function (program, index) {
        var argumentsList = program.argumentLists && program.argumentLists.get(index);
        return argumentsList || op.tableGet(program.constants, index);
    };
    /* Call metadata is immutable only when the same constant is never read
     * as an ordinary value. Share this classification across both adoption
     * routes; copying every array would break embedder-built programs. */
    op.argumentOnlyConstants = function (program) {
        /* Keys are constant numbers, not guest property names. Paged integer
         * membership avoids transient string keys and remains indexed when
         * an ordinary object's optional hash cannot be allocated. */
        var argumentsOnly = new PagedTable(true), code = program.code || [];
        var pc = 0;
        while (pc < code.length) {
            var opcode = code[pc], width = op.WIDTHS[opcode];
            if (!width) return new PagedTable(true);
            /* Lists and CONST payloads are final operands in the schema. */
            if (opcode === op.CALL || opcode === op.CALL_EVAL || opcode === op.CONSTRUCT) {
                argumentsOnly.set(code[pc + (opcode === op.CONSTRUCT ? 3 : 4)], 1);
            }
            pc += width;
        }
        /* Keep only the candidate set. Generated numeric tables can contain
         * vastly more ordinary constants than calls; recording all of those
         * just to subtract them duplicates the constant pool in a dictionary.
         * A second scan also handles CONST before or after the matching call. */
        pc = 0;
        while (pc < code.length) {
            opcode = code[pc];
            width = op.WIDTHS[opcode];
            if (opcode === op.CONST) {
                var constant = code[pc + width - 1];
                if (argumentsOnly.get(constant)) argumentsOnly.set(constant, 0);
            }
            pc += width;
        }
        return argumentsOnly;
    };
    op.setArgumentList = function (program, index, registers) {
        if (program.argumentLists) program.argumentLists.set(index, registers);
        else op.tableSet(program.constants, index, registers);
    };
    op.createWordArena = function (sourceLength) {
        if (typeof Int32Array !== "function") return null;
        var capacity = Math.max(INITIAL_WORD_CAPACITY,
            Math.min(sourceLength, MAX_WORKSPACE_WORDS));
        return {words: new Int32Array(capacity), used: 0};
    };
    function WordBuffer(packed, arena) {
        this.packed = !!packed && typeof Int32Array === "function";
        this.arena = this.packed ? arena || null : null;
        this.arenaStart = this.arena ? this.arena.used : 0;
        this.words = this.arena ? this.arena.words.subarray(this.arenaStart) :
            this.packed ? null : [];
        this.length = 0;
        this.capacity = this.arena ? this.words.length : 0;
        if (!this.packed) this.appendKnownWords = this.append;
    }
    WordBuffer.prototype.grow = function (required) {
        var capacity = this.capacity || INITIAL_WORD_CAPACITY;
        while (capacity < required) capacity *= 2;
        var replacement = new Int32Array(capacity);
        if (this.length) replacement.set(this.words.subarray(0, this.length));
        this.words = replacement;
        this.capacity = capacity;
        /* An underestimated workspace is not a language limit. Keep the
         * private prefix reserved until its function sink completes. */
        this.arena = null;
    };
    WordBuffer.prototype.append = function (values) {
        var index = 0;
        if (!this.packed) {
            while (index < values.length) this.words.push(values[index++]);
            this.length = this.words.length;
            return;
        }
        var required = this.length + values.length;
        if (required > this.capacity) this.grow(required);
        while (index < values.length) {
            var value = values[index++];
            if (value !== (value | 0)) throw new RangeError("invalid bytecode word");
            this.words[this.length++] = value;
        }
        if (this.arena) this.arena.used = this.arenaStart + this.length;
    };
    /* Instruction producers already supply canonical signed words (opcode,
     * allocated register/constant indices and bounded PCs). Batch those words
     * through the normal typed-array API rather than reinterpreting a JS loop
     * per word. Keep append's checked behavior for non-producer callers. */
    WordBuffer.prototype.appendKnownWords = function (values) {
        if (!values.length) return;
        var required = this.length + values.length;
        if (required > this.capacity) this.grow(required);
        this.words.set(values, this.length);
        this.length = required;
        if (this.arena) this.arena.used = this.arenaStart + this.length;
    };
    /* Rewriters can copy an existing instruction span without materializing
     * an ordinary array of its words. Typed views borrow the source backing;
     * the fallback copies directly and preserves the ES3 host path. */
    WordBuffer.prototype.appendKnownRange = function (values, start, end) {
        if (start === end) return;
        var required = this.length + end - start;
        if (this.packed && required > this.capacity) this.grow(required);
        if (this.packed && typeof values.subarray === "function") {
            this.words.set(values.subarray(start, end), this.length);
        } else {
            var destination = this.length;
            while (start < end) this.words[destination++] = values[start++];
        }
        this.length = required;
        if (this.arena) this.arena.used = this.arenaStart + this.length;
    };
    WordBuffer.prototype.finish = function () {
        if (!this.packed) return this.words;
        return this.words ? this.words.subarray(0, this.length) : new Int32Array(0);
    };
    WordBuffer.prototype.releaseWorkspace = function (arena) {
        if (arena) arena.used = this.arenaStart;
    };
    op.WordBuffer = WordBuffer;
    op.copyWords = function (words, start, end) {
        if (typeof words.slice === "function") return words.slice(start, end);
        var result = [], index = start;
        while (index < end) result.push(words[index++]);
        return result;
    };

    /* Boundaries for analyses confined to straight-line basic blocks. Handler
     * landing sites and scope/handler changes must split blocks even when an
     * analysis does not propagate facts over exceptional edges. A null result
     * means the caller must decline its optional transformation. This is not
     * a complete exception-edge CFG or permission to carry facts into a catch. */
    function compareBytecodePositions(left, right) { return left - right; }

    op.basicBlockLayout = function (code, allowHandlers) {
        var boundaries = {0: true}, hasHandlers = false, pc, opcode, next;
        for (pc = 0; pc < code.length; pc = next) {
            opcode = code[pc];
            if (!op.SOURCE_OPERANDS[opcode] || opcode === op.ENTER_WITH) return null;
            next = pc + op.WIDTHS[opcode];
            if (opcode === op.PUSH_CATCH || opcode === op.PUSH_CATCH_SCOPE) {
                if (!allowHandlers) return null;
                hasHandlers = true;
                boundaries[code[pc + 1]] = true;
                boundaries[next] = true;
            } else if (opcode === op.POP_CATCH || opcode === op.LEAVE_WITH) {
                if (!allowHandlers) return null;
                hasHandlers = true;
                boundaries[next] = true;
            } else if (opcode === op.JUMP || opcode === op.JUMP_IF_FALSE) {
                boundaries[code[pc + (opcode === op.JUMP ? 1 : 2)]] = true;
                boundaries[next] = true;
            } else if (opcode === op.RETURN || opcode === op.THROW ||
                    opcode === op.INVALID_ASSIGNMENT) {
                boundaries[next] = true;
            }
        }
        /* Sequential analyses should not perform a missing-property lookup
         * for every non-boundary instruction. Keep the deduplicated map for
         * random access, and publish ordered positions for cursor walks. */
        var starts = [], key;
        for (key in boundaries) {
            if (Object.prototype.hasOwnProperty.call(boundaries, key)) {
                starts.push(Number(key));
            }
        }
        starts.sort(compareBytecodePositions);
        return {boundaries: boundaries, starts: starts, hasHandlers: hasHandlers};
    };

    root.GuestVMBytecode = op;
    if (typeof module !== "undefined" && module.exports) module.exports = op;
}(this));
