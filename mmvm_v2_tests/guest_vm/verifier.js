(function (root) {
    var op = root.GuestVMBytecode;
    if (typeof module !== "undefined" && module.exports) op = require("./bytecode.js");

    var MAX_ARRAY_CAPACITY = 67108860;

    function requireRegister(program, value, pc) {
        if (value < 0 || value >= program.registerCount || value !== Math.floor(value)) {
            throw new Error("invalid register " + value + " at bytecode " + pc);
        }
    }

    function verify(program) {
        var code = program.code;
        var constants = program.constants, pagedConstants = !!constants.pages;
        var jumps = [];
        var pc = 0;
        var registerCount = program.registerCount;
        while (pc < code.length) {
            var opcode = code[pc];
            var width = op.WIDTHS[opcode];
            if (!width) throw new Error("invalid opcode " + opcode + " at bytecode " + pc);
            if (pc + width > code.length) throw new Error("truncated bytecode at " + pc);

            /* Register ownership comes from the same layout as packing and
             * execution, not a second opcode classification. CALL's optional
             * receiver is checked separately below; its other operands obey
             * the ordinary destination/source contract. No operand arrays or
             * callbacks are allocated by this walk. */
            var sources = op.SOURCE_OPERANDS[opcode];
            var sourceCount = sources.length;
            if (opcode === op.CALL || opcode === op.CALL_EVAL) sourceCount--;
            var destination = op.DESTINATION_OPERANDS[opcode];
            var operandIndex = destination ? -1 : 0;
            while (operandIndex < sourceCount) {
                var position = operandIndex < 0 ? destination : sources[operandIndex];
                var value = code[pc + position];
                /* Ordinary bytecode registers are signed words. Retain the
                 * historical numeric validation for unusual public program
                 * descriptors, rather than truncating or narrowing them. */
                if (value < 0 || value >= registerCount || value !== (value | 0)) {
                    requireRegister(program, value, pc);
                }
                operandIndex++;
            }

            /* If the layout accounts for every operand as register storage,
             * validation is complete. Do not decode ordinary moves/arithmetic
             * again through the constant/edge/lexical policy below. CALL's
             * optional receiver was excluded above and cannot take this path. */
            if (sourceCount + (destination ? 1 : 0) === width - 1) {
                pc += width;
                continue;
            }

            if (opcode === op.CONST || opcode === op.GET_GLOBAL ||
                opcode === op.TYPEOF_GLOBAL ||
                opcode === op.MAKE_FUNCTION) {
                if (code[pc + 2] < 0 || code[pc + 2] >= program.constants.length) {
                    throw new Error("invalid constant at bytecode " + pc);
                }
            } else if (opcode === op.SET_GLOBAL) {
                if (code[pc + 1] < 0 || code[pc + 1] >= program.constants.length) {
                    throw new Error("invalid global name at bytecode " + pc);
                }
            } else if (opcode === op.GET_NAME || opcode === op.GET_NAME_RECEIVER || opcode === op.TYPEOF_NAME ||
                       opcode === op.DELETE_NAME) {
                if (code[pc + 2] < 0 || code[pc + 2] >= program.constants.length) {
                    throw new Error("invalid name constant at bytecode " + pc);
                }
                if (opcode === op.GET_NAME_RECEIVER &&
                        typeof (pagedConstants ? constants.get(code[pc + 2]) : constants[code[pc + 2]]) !== "string") {
                    throw new Error("call reference name is not a string at bytecode " + pc);
                }
            } else if (opcode === op.SET_NAME) {
                if (code[pc + 1] < 0 || code[pc + 1] >= program.constants.length) {
                    throw new Error("invalid name constant at bytecode " + pc);
                }
            } else if (opcode === op.GET_LOCAL) {
                requireLexicalOperand(code[pc + 2], "depth", pc);
                requireLexicalOperand(code[pc + 3], "slot", pc);
            } else if (opcode === op.SET_LOCAL) {
                requireLexicalOperand(code[pc + 1], "depth", pc);
                requireLexicalOperand(code[pc + 2], "slot", pc);
            } else if (opcode === op.GET_PROPERTY_CONST ||
                       opcode === op.SET_PROPERTY_CONST ||
                       opcode === op.DELETE_PROPERTY_CONST) {
                if (opcode === op.SET_PROPERTY_CONST) {
                    if (code[pc + 2] < 0 || code[pc + 2] >= program.constants.length) {
                        throw new Error("invalid property constant at bytecode " + pc);
                    }
                } else {
                    if (code[pc + 3] < 0 || code[pc + 3] >= program.constants.length) {
                        throw new Error("invalid property constant at bytecode " + pc);
                    }
                }
                /* Property-name constants are strings, not arbitrary values.
                 * Consumers may rely on this after bytecode verification. */
                var nameIndex = code[pc + (opcode === op.SET_PROPERTY_CONST ? 2 : 3)];
                if (typeof (pagedConstants ? constants.get(nameIndex) : constants[nameIndex]) !== "string") {
                    throw new Error("property-name constant is not a string at bytecode " + pc);
                }
            } else if (opcode === op.JUMP) {
                jumps.push(code[pc + 1]);
            } else if (opcode === op.PUSH_CATCH_SCOPE) {
                jumps.push(code[pc + 1]);
                var scopeName = code[pc + 2];
                if (scopeName < 0 || scopeName >= program.constants.length ||
                        typeof (pagedConstants ? constants.get(scopeName) : constants[scopeName]) !== "string") {
                    throw new Error("invalid catch name at bytecode " + pc);
                }
            } else if (opcode === op.PUSH_CATCH) {
                jumps.push(code[pc + 1]);
                var catchBinding = code[pc + 2];
                var catchBindingValid = false;
                if (catchBinding < 0) {
                    var catchNameConstant = -catchBinding - 1;
                    catchBindingValid = catchNameConstant >= 0 &&
                        catchNameConstant < program.constants.length;
                } else if (program.bindings) {
                    catchBindingValid = catchBinding < program.bindings.length;
                }
                if (!catchBindingValid) {
                    throw new Error("invalid catch binding at bytecode " + pc);
                }
            } else if (opcode === op.JUMP_IF_FALSE) {
                jumps.push(code[pc + 2]);
            } else if (opcode === op.CALL || opcode === op.CALL_EVAL) {
                if (code[pc + 3] >= 0) requireRegister(program, code[pc + 3], pc);
                requireArgumentList(program, code[pc + 4], pc);
            } else if (opcode === op.CONSTRUCT) {
                requireArgumentList(program, code[pc + 3], pc);
                var message = code[pc + 4];
                if (message < 0 || message >= constants.length || message !== (message | 0) ||
                    typeof (pagedConstants ? constants.get(message) : constants[message]) !== "string") {
                    throw new Error("invalid constructor diagnostic at bytecode " + pc);
                }
            } else if (opcode === op.MAKE_REGEXP) {
                if (code[pc + 2] < 0 || code[pc + 2] >= program.constants.length ||
                    code[pc + 3] < 0 || code[pc + 3] >= program.constants.length) {
                    throw new Error("invalid regexp constant at bytecode " + pc);
                }
            } else if (opcode === op.MAKE_ARRAY) {
                if (code[pc + 2] < 0 || code[pc + 2] > MAX_ARRAY_CAPACITY ||
                    code[pc + 2] !== Math.floor(code[pc + 2])) {
                    throw new Error("invalid initial Array capacity at bytecode " + pc);
                }
            }
            pc += width;
        }
        if (pc !== code.length) throw new Error("bytecode has trailing partial instruction");
        /* Validate the relatively small set of edges against a second linear
         * instruction walk. A property per instruction wastes substantial
         * space on large straight-line initializers and is unnecessary. */
        jumps.sort(function (left, right) { return left - right; });
        pc = 0;
        var index = 0;
        while (index < jumps.length) {
            var target = jumps[index];
            while (pc < target && pc < code.length) pc += op.WIDTHS[code[pc]];
            if (pc !== target || pc >= code.length) {
                throw new Error("jump target is not an instruction boundary: " + jumps[index]);
            }
            index++;
        }
        return program;
    }

    function requireLexicalOperand(value, name, pc) {
        if (value < 0 || value !== Math.floor(value)) {
            throw new Error("invalid lexical " + name + " at bytecode " + pc);
        }
    }

    function requireArgumentList(program, constantIndex, pc) {
        if (constantIndex < 0 || constantIndex >= program.constants.length) {
            throw new Error("invalid argument-list constant at bytecode " + pc);
        }
        var constants = program.constants;
        var registers = op.constantAt(program, constantIndex);
        if (!registers || typeof registers.length !== "number") {
            throw new Error("invalid argument list at bytecode " + pc);
        }
        var index = 0;
        while (index < registers.length) {
            requireRegister(program, registers[index++], pc);
        }
    }

    root.GuestVMVerify = verify;
    if (typeof module !== "undefined" && module.exports) module.exports = verify;
}(this));
