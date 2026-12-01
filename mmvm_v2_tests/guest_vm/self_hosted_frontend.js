/* Front-end entry point intended to execute inside a guest JSContext.  Parser
 * ASTs and compiler products created here are therefore ordinary guest
 * objects owned by that context's JSRuntime heap.  The bootstrap currently
 * still compiles these implementation modules before entering the context;
 * adopting the returned program record without materializing host objects is
 * the next integration boundary. */
var SelfHostedParser, SelfHostedCompiler, selfHostedVerify;
var ProgramDebugLayout = require("./program_debug_layout.js");

function ensureFrontend(frontend) {
    if (frontend) {
        SelfHostedParser = frontend.Parser;
        SelfHostedCompiler = frontend.Compiler;
        selfHostedVerify = frontend.verify;
    } else if (!SelfHostedParser) {
        SelfHostedParser = require("./parser.js");
        SelfHostedCompiler = require("./compiler.js");
        selfHostedVerify = require("./verifier.js");
    }
}

exports.parse = function (source, filename) {
    ensureFrontend();
    return new SelfHostedParser(source, filename,
        {compactLiterals: true}).parseProgram();
};

exports.compileAst = function (ast, consumeAst) {
    ensureFrontend();
    return selfHostedVerify(new SelfHostedCompiler(null, null, false,
        {consumeAst: !!consumeAst}).compile(ast));
};

/* Native adoption consumes descriptors, not retained AST/hint graphs. Keep
 * this policy shared by load, eval and Function; public AST compilation and
 * the structured backend retain their default metadata behavior. Source text
 * is still retained exactly for Function.prototype.toString and diagnostics. */
function nativeCompilerOptions(captureLocations, wordArena, finishFunction) {
    return {consumeAst: true, captureLocations: captureLocations,
        packedWords: true, pagedTables: !!wordArena, wordArena: wordArena || null,
        captureHints: false, reuseStatementTemps: true,
        finishFunction: finishFunction};
}

exports.compile = function (source, filename, options) {
    ensureFrontend();
    var captureLocations = !options || options.captureLocations !== false;
    var ast = new SelfHostedParser(source, filename,
        {compactLiterals: true, shareIdentifiers: true,
         captureLocations: captureLocations}).parseProgram();
    return selfHostedVerify(new SelfHostedCompiler(null, null, false,
        nativeCompilerOptions(captureLocations, options && options.wordArena,
            options && options.finishFunction)).compile(ast));
};

function adoptProgramDescriptor(program, contextAnchor, consumeLocations) {
    if (typeof __guestVMProgramCreate !== "function") {
        throw new Error("self-hosted program adoption is unavailable");
    }
    /* Adoption allocates before the destination callable exists. Keep the
     * descriptor graph itself in an explicit guest root first: its strings
     * and nested descriptors are the source from which the permanent program
     * records are populated. Relying only on a suspended function-local
     * value makes their construction lifetime an accidental property of the
     * bytecode compiler's register allocation.
     *
     * Once created, root the incomplete callable as well. Recursive adoption
     * can then collect safely while both the source graph and destination
     * graph are only partially traversed and published. */
    retainAdoptionRoot(program);
    try {
        var bindingRegisters = program.bindingRegisters;
        var parameterSlots = program.parameterSlots || [];
        var bindings = program.bindings || [];
        var callable = __guestVMProgramCreate(
            program.code.length,
            program.constants.length,
            bindingRegisters ? bindingRegisters.length : 0,
            parameterSlots.length,
            program.registerCount || 0,
            program.argumentsSlot === undefined ? -1 : program.argumentsSlot,
            program.thisSlot === undefined ? -1 : program.thisSlot,
            program.functionNameSlot === undefined ? -1 : program.functionNameSlot,
            !!program.usesArguments,
            bindings.length,
            !!program.strict,
            !!program.evalCode,
            contextAnchor,
            program.source || null, programDebugData(program, consumeLocations));
        retainAdoptionRoot(callable);
        try {
            if (!bindingRegisters) {
                var bindingIndex = 0;
                while (bindingIndex < bindings.length) {
                    __guestVMProgramSetBindingName(callable, bindingIndex,
                        bindings[bindingIndex]);
                    bindingIndex++;
                }
            }
            __guestVMProgramSetCode(callable, 0, program.code);
            var constants = program.constants, constantRegisters = program.constantRegisters;
            var pagedConstants = !!constants.pages, pagedRegisters = !!constantRegisters.pages;
            var index = 0;
            while (index < constants.length) {
                var constant = SelfHostedCompiler.constantAt(program, index);
                if (constant && typeof constant === "object" &&
                    constant.code && constant.constants) {
                    constant = adoptProgramDescriptor(
                        constant, contextAnchor, consumeLocations);
                }
                __guestVMProgramSetConstant(callable, index, constant);
                index++;
            }
            index = 0;
            while (index < constantRegisters.length) {
                var constantRegister = pagedRegisters ? constantRegisters.get(index) : constantRegisters[index];
                __guestVMProgramSetVector(callable, 0, index,
                    constantRegister === undefined ? -1 : constantRegister);
                index++;
            }
            index = 0;
            while (bindingRegisters && index < bindingRegisters.length) {
                __guestVMProgramSetVector(callable, 1, index,
                                          bindingRegisters[index]);
                index++;
            }
            index = 0;
            while (index < parameterSlots.length) {
                __guestVMProgramSetVector(callable, 2, index,
                                          parameterSlots[index]);
                index++;
            }
        } finally {
            releaseAdoptionRoot();
        }
        return callable;
    } finally {
        releaseAdoptionRoot();
    }
}

var selfHostedAdoptionRoots = [];

/* A traced, paged statement map; no retained AST or source-position graph.
 * Keep bounded allocations through adoption, not just during compilation.
 * Flattening these triples recreated a large tagged vector precisely when
 * the nonmoving heap is fragmented by the frontend's temporary objects. */
function programDebugData(program, consumeLocations) {
    var location = program.location || {};
    var result = [];
    result[ProgramDebugLayout.FILENAME] = program.filename || location.filename || "<unknown>";
    result[ProgramDebugLayout.DEFAULT_LINE] = location.line || 1;
    result[ProgramDebugLayout.DEFAULT_COLUMN] = location.column || 1;
    var pages = [], page = null, count = 0;
    result[ProgramDebugLayout.LOCATIONS] = pages;
    SelfHostedCompiler.visitSourceLocations(program.sourceLocations, function (pc, at) {
        if ((count & ProgramDebugLayout.PAGE_LOCATION_MASK) === 0) {
            page = [];
            pages.push(page);
        }
        page.push(pc, at.line, at.column);
        count++;
    });
    result[ProgramDebugLayout.LOCATION_COUNT] = count;
    /* Only the private consuming frontend transfers ownership. Public
     * adoptProgram callers may keep inspecting their descriptors. */
    if (consumeLocations) program.sourceLocations = null;
    return result;
}

function retainAdoptionRoot(value) {
    selfHostedAdoptionRoots.push(value);
}

function releaseAdoptionRoot() {
    if (selfHostedAdoptionRoots.length <= 0) {
        throw new Error("program adoption root stack underflow");
    }
    selfHostedAdoptionRoots.pop();
}

exports.adoptProgram = adoptProgramDescriptor;

exports.compileExecutable = function (source, filename, contextAnchor,
                                      owningGlobal, captureLocations) {
    ensureFrontend();
    /* Retain exact source and, when requested, compact statement boundaries.
     * Adoption consumes these into traced debug metadata rather than keeping
     * the AST's source-position graph alive. */
    var program = exports.compile(source, filename, {
        captureLocations: !!captureLocations,
        /* This sink consumes word views synchronously. A generic frontend
         * callback may retain its descriptor, so scratch reuse is opt-in. */
        wordArena: SelfHostedCompiler.createWordArena(source.length),
        finishFunction: function (nestedProgram) {
            return adoptProgramDescriptor(selfHostedVerify(nestedProgram), contextAnchor, true);
        }
    });
    var executable = adoptProgramDescriptor(program, contextAnchor, true);
    var globalDeclarations = program.globalDeclarations || [];
    /* The returned closure needs the adopted callable and declaration names,
     * not the compiler's temporary descriptor graph and numeric builders. */
    program = null;
    return function () {
        /* Adopted programs enter as guest bytecode calls rather than through
         * JSContext.startProgram. Reproduce global declaration
         * instantiation before their first instruction, including bindings
         * which are read by their own initializer. In sloppy script code an
         * unqualified call supplies the owning global as `this`. */
        var globalObject = owningGlobal || this;
        var declarationIndex = 0;
        while (declarationIndex < globalDeclarations.length) {
            var declarationName = globalDeclarations[declarationIndex++];
            if (typeof globalObject[declarationName] === "undefined") {
                globalObject[declarationName] = undefined;
            }
        }
        return executable();
    };
};

exports.compileEvalExecutable = function (source, filename, inheritedStrict) {
    ensureFrontend();
    var ast = new SelfHostedParser(source, filename,
        {strict: !!inheritedStrict, compactLiterals: true,
         shareIdentifiers: true, captureLocations: false}).parseProgram();
    var dynamicOuter = [
        {bindings: {}, createsEnvironment: false, dynamic: true}
    ];
    var program = ast.strict ?
        SelfHostedCompiler.compileStrictEval(ast, dynamicOuter,
            nativeCompilerOptions(false)) :
        SelfHostedCompiler.compileSloppyDirectEval(ast, null,
            nativeCompilerOptions(false));
    selfHostedVerify(program);
    var callable = adoptProgramDescriptor(program);
    callable.__guestVMEvalDeclarations = program.evalDeclarations || [];
    callable.__guestVMEvalFunctionDeclarations = program.evalFunctionDeclarations || [];
    return callable;
};

/* Indirect eval is global code rather than a direct-eval extension of the
 * caller's lexical environment. Keep this as a guest function so the native
 * engine enters the existing self-hosted front end through an ordinary
 * bytecode frame. The returned executable carries declaration metadata;
 * the engine's continuation instantiates it in the caller's global realm. */
exports.compileIndirectEvalExecutable = function (source) {
    ensureFrontend();
    var ast = new SelfHostedParser(source, "<eval>",
        {compactLiterals: true, shareIdentifiers: true,
         captureLocations: false}).parseProgram();
    /* Eval returns the last non-empty statement completion, unlike load.
     * A strict indirect eval additionally owns its declarations; neither
     * form inherits the compiler module's lexical environment. */
    var program = ast.strict ? SelfHostedCompiler.compileStrictEval(ast, null,
        nativeCompilerOptions(false)) :
        new SelfHostedCompiler(null, null, false,
            nativeCompilerOptions(false)).compile(ast, true);
    selfHostedVerify(program);
    var callable = adoptProgramDescriptor(
        program, exports.compileIndirectEvalExecutable);
    callable.__guestVMGlobalDeclarations = program.globalDeclarations || [];
    callable.__guestVMGlobalFunctionDeclarations = program.globalFunctionDeclarations || [];
    return callable;
};

exports.installEvalCompiler = function (frontend) {
    ensureFrontend(frontend);
    if (typeof __guestVMInstallEvalCompiler !== "function") {
        throw new Error("self-hosted eval installation is unavailable");
    }
    __guestVMInstallEvalCompiler(exports.compileEvalExecutable,
                                 exports.compileIndirectEvalExecutable,
                                 exports.compileFunctionExecutable);
};

/* Ordinary Function-constructor arguments, including their observable
 * left-to-right ToString conversions. The parser/compiler run as guest code;
 * adoption returns a callable without executing its body. */
exports.compileFunctionExecutable = function () {
    ensureFrontend();
    var parameters = [];
    var index = 0;
    while (index + 1 < arguments.length) {
        parameters.push(String(arguments[index++]));
    }
    var body = arguments.length ? String(arguments[arguments.length - 1]) : "";
    var parameterSource = parameters.join(",");
    /* Validate the parameter grammar separately so a closing parenthesis in
     * an argument cannot inject a body into the combined source. */
    var parameterAst = new SelfHostedParser("function anonymous(" + parameterSource + "\n) {}",
        "<Function>", {compactLiterals: true}).parseProgram();
    if (parameterAst.body.length !== 1 ||
            parameterAst.body[0].type !== "FunctionDeclaration" ||
            parameterAst.body[0].body.body.length !== 0) {
        throw new SyntaxError("invalid Function constructor parameters");
    }
    var source = "function anonymous(" + parameterSource + "\n) {\n" + body + "\n}";
    var ast = new SelfHostedParser(source, "<Function>",
        {compactLiterals: true, shareIdentifiers: true,
         captureLocations: false}).parseProgram();
    if (ast.body.length !== 1 || ast.body[0].type !== "FunctionDeclaration") {
        throw new SyntaxError("invalid Function constructor source");
    }
    var compiler = new SelfHostedCompiler(null, null, false, nativeCompilerOptions(false));
    compiler.filename = "<Function>";
    return adoptProgramDescriptor(selfHostedVerify(compiler.compileFunction(ast.body[0])));
};
