/* Compile a source file without executing it, reporting optimization coverage.
 * Run from mmvm_v2_tests on Node, js_min, or the standalone guest shell:
 *   node guest_vm/tools/inspect_bytecode_optimization.js [--functions] file.js
 *   node guest_vm/tools/inspect_bytecode_optimization.js --execution --functions file.js
 *   node guest_vm/tools/inspect_bytecode_optimization.js --instruction ADD 169 file.js
 * Add --paged to inspect the execution compiler's paged metadata allocation.
 * Leading --seeded uses a standalone image's embedded compiler, not disk
 * sources. --code-digests compares its emitted words across retained images.
 * The instruction search reports candidates, not an execution trace.
 * Use /dev/stdin to inspect source extracted by another trusted JS tool.
 * By default this inspects current source; --seeded selects the image instead.
 * --execution uses the shared native-JSContext compiler policy, including
 * unique virtual temporaries before optimization. The default public policy
 * remains available for existing instruction-PC investigations.
 * Add --reuse-temporaries to inspect the bounded bootstrap compiler policy
 * instead, including when comparing --seeded images across a refactor.
 */
(function (shellArguments) {
    var nodeHost = typeof module !== "undefined" && module.exports;
    var args, Compiler, Parser, Bytecode, StringHash, readSource, report;
    if (nodeHost) {
        args = process.argv.slice(2);
        Compiler = require("../compiler.js");
        Parser = require("../parser.js");
        Bytecode = require("../bytecode.js");
        StringHash = require("../string_hash.js");
        readSource = function (name) { return require("fs").readFileSync(name, "utf8"); };
        report = function (line) { console.log(line); };
    } else {
        args = shellArguments;
        var seeded = args[0] === "--seeded";
        if (seeded) {
            args = args.slice(1);
            if (typeof GuestStandaloneFrontend === "undefined") {
                throw new Error("--seeded requires a standalone guest image");
            }
        } else {
            load("guest_vm/unicode_identifier_data.js");
            load("guest_vm/tokenizer.js");
            load("guest_vm/parser.js");
            load("guest_vm/bytecode.js");
            load("guest_vm/register_allocator.js");
            load("guest_vm/bytecode_optimizer.js");
            load("guest_vm/function_analysis.js");
            load("guest_vm/compiler.js");
            load("guest_vm/string_hash.js");
        }
        Compiler = GuestVMCompiler;
        Parser = GuestVMParser;
        Bytecode = GuestVMBytecode;
        StringHash = GuestVMStringHash;
        readSource = read;
        report = print;
    }
    var detailed = false, traceErrors = false, executionPolicy = false, pagedPolicy = false;
    var reuseTemporaries = false;
    var codeDigests = false;
    while (args[0] === "--functions" || args[0] === "--trace-errors" ||
            args[0] === "--execution" || args[0] === "--paged" || args[0] === "--code-digests" ||
            args[0] === "--reuse-temporaries") {
        if (args[0] === "--functions") detailed = true;
        else if (args[0] === "--execution") executionPolicy = true;
        else if (args[0] === "--paged") pagedPolicy = true;
        else if (args[0] === "--code-digests") codeDigests = true;
        else if (args[0] === "--reuse-temporaries") reuseTemporaries = true;
        else traceErrors = true;
        args = args.slice(1);
    }
    if (traceErrors) {
        var traceMethod = function (label, original) {
            return function () {
                try { return original.apply(this, arguments); }
                catch (error) {
                    var input = arguments[0];
                    /* Preserve the original diagnostic even if the guest's
                     * generic Error-to-string conversion is incomplete. */
                    var message = error && typeof error.message === "string" ?
                        error.message : typeof error === "string" ? error : "<thrown value>";
                    report("frontend error in " + label +
                        (input && input.type ? " (" + input.type + ")" : "") +
                        ": " + message);
                    throw error;
                }
            };
        };
        var traceOwner = function (owner, label) {
            var name;
            for (name in owner) {
                if (Object.prototype.hasOwnProperty.call(owner, name) &&
                    typeof owner[name] === "function") {
                    owner[name] = traceMethod(label + "." + name, owner[name]);
                }
            }
        };
        traceOwner(Parser.prototype, "Parser");
        traceOwner(Compiler.prototype, "Compiler");
        traceOwner(nodeHost ? require("../function_analysis.js") :
            GuestVMFunctionAnalysis, "FunctionAnalysis");
        traceOwner(nodeHost ? require("../register_allocator.js") :
            GuestVMRegisterAllocator, "RegisterAllocator");
        traceOwner(nodeHost ? require("../bytecode_optimizer.js") :
            GuestVMBytecodeOptimizer, "BytecodeOptimizer");
    }
    var instructionName = null, instructionPC = -1;
    if (args[0] === "--instruction") {
        instructionName = args[1];
        instructionPC = Number(args[2]);
        if (!Bytecode[instructionName] || instructionPC < 0 ||
                instructionPC !== Math.floor(instructionPC)) {
            throw new Error("expected --instruction OPCODE PC source-file");
        }
        args = args.slice(3);
    }
    if (args.length !== 1) throw new Error(
        "expected [--seeded] [--execution] [--reuse-temporaries] [--paged] [--functions] [--code-digests] [--trace-errors] [--instruction OPCODE PC] source-file");
    if (reuseTemporaries && !executionPolicy) {
        throw new Error("--reuse-temporaries requires --execution");
    }
    var totals = {programs: 0, analyzed: 0, stateLimited: 0, workLimited: 0,
                  fused: 0, redundant: 0, conversions: 0,
                  registers: 0, registersBeforePacking: 0, handlerPrograms: 0,
                  handlerRegisters: 0, argumentTables: 0, emptyArgumentTables: 0,
                  programsWithoutArgumentLists: 0, argumentWords: 0};
    function describe(record) {
        var fields = [], name;
        for (name in record) {
            if (Object.prototype.hasOwnProperty.call(record, name)) {
                fields.push(name + "=" + record[name]);
            }
        }
        return fields.join(" ");
    }
    function inspect(program) {
        if (instructionName && program.code[instructionPC] === Bytecode[instructionName]) {
            var location = Bytecode.findSourceLocation(program.sourceLocations, instructionPC);
            report("instruction candidate " + (program.name || "<script/anonymous>") +
                " pc=" + instructionPC + " location=" +
                (location ? location.filename + ":" + location.line + ":" +
                    location.column : "<unknown>"));
        }
        var stats = program.optimizationStats || {};
        var handlers = 0, packingBarriers = 0;
        for (var pc = 0; pc < program.code.length; pc += Bytecode.WIDTHS[opcode]) {
            var opcode = program.code[pc];
            if (opcode === Bytecode.PUSH_CATCH || opcode === Bytecode.PUSH_CATCH_SCOPE) handlers++;
            if (opcode === Bytecode.PUSH_CATCH || opcode === Bytecode.PUSH_CATCH_SCOPE ||
                    opcode === Bytecode.POP_CATCH || opcode === Bytecode.ENTER_WITH ||
                    opcode === Bytecode.LEAVE_WITH) packingBarriers++;
        }
        totals.programs++;
        if (codeDigests) report("bytecode " + (program.name || "<script/anonymous>") +
            " registers=" + program.registerCount + " words=" + program.code.length +
            " digest=" + (StringHash.hashStringBytes(
                Array.prototype.join.call(program.code, ",")) >>> 0));
        if (pagedPolicy) {
            var argumentLists = program.argumentLists;
            if (argumentLists) {
                totals.argumentTables++;
                totals.argumentWords += argumentLists.words.length;
                if (argumentLists.words.length === 0) totals.emptyArgumentTables++;
            }
            if (!argumentLists || argumentLists.words.length === 0) {
                totals.programsWithoutArgumentLists++;
            }
        }
        totals.registers += program.registerCount;
        totals.registersBeforePacking += stats.registersBeforePacking || program.registerCount;
        if (handlers) {
            totals.handlerPrograms++;
            totals.handlerRegisters += program.registerCount;
        }
        if (stats.int32AnalysisBlocks) totals.analyzed++;
        if (stats.int32AnalysisStateBudgetExceeded) totals.stateLimited++;
        if (stats.int32AnalysisBudgetExceeded) totals.workLimited++;
        totals.fused += stats.fusedInt32Arithmetic || 0;
        totals.redundant += stats.redundantInt32Conversions || 0;
        totals.conversions += stats.unaryInt32Conversions || 0;
        if (detailed) report((program.name || "<script/anonymous>") +
            " registers=" + program.registerCount + " handlers=" + handlers +
            " packingBarriers=" + packingBarriers + " " + describe(stats));
        return program;
    }
    var started = new Date().getTime();
    var source = readSource(args[0]);
    var ast = new Parser(source, args[0], executionPolicy ?
        {compactLiterals: true, shareIdentifiers: true} : undefined).parseProgram();
    var compilerOptions = executionPolicy ?
        Compiler.executionOptions({reuseStatementTemps: reuseTemporaries, finishFunction: inspect}) :
        {consumeAst: true, finishFunction: inspect};
    if (pagedPolicy) {
        compilerOptions.pagedTables = true;
        compilerOptions.wordArena = Compiler.createWordArena(source.length);
    }
    inspect(new Compiler(null, null, null, compilerOptions).compile(ast));
    report("optimization totals " + describe(totals));
    report("parse/compile ms " + (new Date().getTime() - started));
}(typeof arguments !== "undefined" ? arguments : []));
