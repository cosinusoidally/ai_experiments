/* Guest-owned ECMAScript regular-expression execution.
 *
 * The host is deliberately not used here.  The parser produces a small tree
 * and the continuation-based matcher keeps every capture/backtracking choice
 * on the guest heap.  This is ES3 source so the same implementation can be
 * bootstrapped by js_min and exercised by newer hosts.
 */
(function () {
    var objectToString = Object.prototype.toString;
    var stringReceiver = __guestStringOperations.receiver;
    var call = __guestStringOperations.call;
    var apply = Function.prototype.apply;
    var convertString = __guestStringOperations.toString;
    var convertNumber = __guestStringOperations.toNumber;
    var convertInteger = __guestStringOperations.toInteger;
    var primitiveIndexOf = __guestStringOperations.indexOfPrimitive;
    var concatStrings = __guestStringOperations.concatStrings;
    var makeRegExp = __guestRegExpPrimitive;
    var replaceRegExpContents = __guestRegExpReplaceContentsPrimitive;
    var RegExpConstructor = RegExp;
    var TypeErrorConstructor = TypeError;
    var substring = String.prototype.substring;
    var LEGACY_CAPTURE_LIMIT = 9;
    /* Constructor result accessors own their state, not a returned mutable
     * match array. Keep only the public captures and final capture; never
     * retain a caller-controlled result array or all of its extra fields. */
    var legacyResult = {subject: "", input: "", match: "", lastParen: "",
                        index: 0, captureCount: 0, captures: []};
    for (var legacyCapture = 0; legacyCapture < LEGACY_CAPTURE_LIMIT; legacyCapture++) {
        legacyResult.captures[legacyCapture] = "";
    }
    function rememberMatch(match, input) {
        var count = match.length - 1;
        var retained = count > LEGACY_CAPTURE_LIMIT ? LEGACY_CAPTURE_LIMIT : count;
        var index = 0, value;
        while (index < retained) {
            value = match[index + 1];
            legacyResult.captures[index++] = value === undefined ? "" : value;
        }
        while (index < legacyResult.captureCount) legacyResult.captures[index++] = "";
        legacyResult.captureCount = retained;
        legacyResult.lastParen = count && match[count] !== undefined ? match[count] : "";
        legacyResult.subject = input;
        legacyResult.input = input;
        legacyResult.match = match[0];
        legacyResult.index = match.index;
        return match;
    }
    function resultGetter(field, captureIndex) {
        return function () {
            "use strict";
            if (this !== RegExpConstructor) return "";
            if (field === "capture") return legacyResult.captures[captureIndex];
            if (field === "left") return call(substring, legacyResult.subject, 0, legacyResult.index);
            if (field === "right") return call(substring, legacyResult.subject,
                legacyResult.index + legacyResult.match.length);
            return legacyResult[field];
        };
    }
    function setResultInput(value) {
        "use strict";
        if (this === RegExpConstructor) legacyResult.input = convertString(value);
    }
    function ignoreResultWrite(value) { "use strict"; }
    var resultDefinitions = [];
    var resultNames = ["input", "$_", "lastMatch", "$&", "lastParen", "$+",
                       "leftContext", "$`", "rightContext", "$'"];
    var resultFields = ["input", "input", "match", "match", "lastParen", "lastParen",
                        "left", "left", "right", "right"];
    for (var resultIndex = 0; resultIndex < resultNames.length; resultIndex++) {
        var resultField = resultFields[resultIndex];
        resultDefinitions.push({name: resultNames[resultIndex], get: resultGetter(resultField),
            set: resultField === "input" ? setResultInput : ignoreResultWrite});
    }
    for (legacyCapture = 0; legacyCapture < LEGACY_CAPTURE_LIMIT; legacyCapture++) {
        resultDefinitions.push({name: "$" + (legacyCapture + 1),
            get: resultGetter("capture", legacyCapture), set: ignoreResultWrite});
    }
    this.__guestRegExpResultDefinitions = resultDefinitions;
    function isRegExp(value) {
        return value !== null && (typeof value === "object" || typeof value === "function") &&
            call(objectToString, value) === "[object RegExp]";
    }
    var setTypedArray = Function.prototype.call.bind(Int32Array.prototype.set);
    var subarrayTypedArray = Function.prototype.call.bind(Int32Array.prototype.subarray);
    function requireRegExp(value) {
        if (!isRegExp(value)) {
            throw new TypeError("RegExp method receiver is not a RegExp");
        }
    }
    var Parser = GuestVMRegExpParser;
    var decimal = Parser.decimal;

    function lowerAscii(code) {
        return code >= 65 && code <= 90 ? code + 32 : code;
    }

    function word(code) {
        return code === 95 || decimal(code) ||
               (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    }

    function white(code) {
        return (code >= 9 && code <= 13) || code === 32 || code === 160 ||
               code === 5760 || code === 6158 ||
               (code >= 8192 && code <= 8202) || code === 8232 ||
               code === 8233 || code === 8239 || code === 8287 ||
               code === 12288 || code === 65279;
    }

    function classEscape(name, code) {
        var matched = name === "d" || name === "D" ? decimal(code) :
                      name === "w" || name === "W" ? word(code) : white(code);
        return name === "D" || name === "W" || name === "S" ? !matched : matched;
    }

    /* Character classes are unions. A set and its complement cover every
     * code unit, independent of case folding. Record that algebraic result
     * once instead of interpreting both predicates for every character. */
    function constantClassResult(terms, invert) {
        if (!terms.length) return !!invert;
        var hasDigit = false, hasNonDigit = false;
        var hasWhite = false, hasNonWhite = false;
        var hasWord = false, hasNonWord = false;
        for (var index = 0; index < terms.length; index++) {
            var term = terms[index];
            if (term.kind !== "classEscape") continue;
            if (term.name === "d") hasDigit = true;
            else if (term.name === "D") hasNonDigit = true;
            else if (term.name === "s") hasWhite = true;
            else if (term.name === "S") hasNonWhite = true;
            else if (term.name === "w") hasWord = true;
            else if (term.name === "W") hasNonWord = true;
        }
        if (hasDigit && hasNonDigit || hasWhite && hasNonWhite || hasWord && hasNonWord) {
            return !invert;
        }
        return null;
    }

    var CLASS_ASCII_LIMIT = 128;
    var CLASS_CACHE_MISS = 1;
    var CLASS_CACHE_MATCH = 2;

    function compileClassPredicate(atom) {
        return {kind: "class", atom: atom,
            constantResult: constantClassResult(atom.terms, atom.invert), asciiCache: null};
    }

    function classMatches(node, code, ignoreCase) {
        if (node.constantResult !== null) return node.constantResult;
        /* Class syntax is immutable. Compile the finite ASCII part lazily
         * into a decision table; cold classes do not pay for 128 evaluations.
         * Separate halves preserve case-sensitive and case-folded results
         * when the same parsed program is shared by different RegExps. */
        var cache = null, cacheIndex = 0;
        if (code >= 0 && code < CLASS_ASCII_LIMIT) {
            cache = node.asciiCache;
            if (!cache) node.asciiCache = cache = new Uint8Array(CLASS_ASCII_LIMIT * 2);
            cacheIndex = code + (ignoreCase ? CLASS_ASCII_LIMIT : 0);
            var cached = cache[cacheIndex];
            if (cached) return cached === CLASS_CACHE_MATCH;
        }
        var atom = node.atom;
        var matched = false;
        var compare = ignoreCase ? lowerAscii(code) : code;
        var index = 0;
        while (index < atom.terms.length && !matched) {
            var term = atom.terms[index++];
            if (term.kind === "classEscape") matched = classEscape(term.name, code);
            else if (term.kind === "literal") {
                matched = compare === (ignoreCase ? lowerAscii(term.code) : term.code);
            } else {
                var start = ignoreCase ? lowerAscii(term.start) : term.start;
                var end = ignoreCase ? lowerAscii(term.end) : term.end;
                matched = compare >= start && compare <= end;
            }
        }
        var result = atom.invert ? !matched : matched;
        if (cache) cache[cacheIndex] = result ? CLASS_CACHE_MATCH : CLASS_CACHE_MISS;
        return result;
    }

    var RX_MATCH = 0;
    var RX_LITERAL = 1;
    var RX_DOT = 2;
    var RX_CLASS = 3;
    var RX_CLASS_ESCAPE = 4;
    var RX_START = 5;
    var RX_END = 6;
    var RX_BOUNDARY = 7;
    var RX_BACKREF = 8;
    var RX_SAVE_START = 9;
    var RX_SAVE_END = 10;
    var RX_SPLIT = 11;
    var RX_JUMP = 12;
    var RX_LOOKAHEAD = 13;
    var RX_REPEAT_INIT = 14;
    var RX_REPEAT_DECIDE = 15;
    var RX_REPEAT_MARK = 16;
    var RX_REPEAT_NEXT = 17;
    var RX_LITERAL_RUN = 18;
    var RX_SIMPLE_REPEAT = 19;
    var RX_INSTRUCTION_WORDS = 8;
    var RX_REPEAT_MINIMUM_OPERAND = 2;
    var RX_REPEAT_FIRST_CAPTURE_OPERAND = 2;
    var RX_REPEAT_CAPTURE_LIMIT_OPERAND = 3;
    var RX_CAPTURE_STATE_WORDS = 2;
    var RX_CAPTURE_UNMATCHED = -1;
    var RX_SIMPLE_REPEAT_BACKTRACK_OPERAND = 4;

    function emit(code, instruction) {
        code.push(instruction);
        return code.length - 1;
    }

    function compileAlternatives(branches, code, compiler) {
        var endJumps = [];
        var branchIndex = 0;
        while (branchIndex < branches.length) {
            var splitIndex = -1;
            if (branchIndex + 1 < branches.length) {
                splitIndex = emit(code, {opcode: RX_SPLIT, first: code.length + 1,
                                         second: 0});
            }
            compileSequence(branches[branchIndex++], code, compiler);
            if (branchIndex < branches.length) {
                endJumps.push(emit(code, {opcode: RX_JUMP, target: 0}));
                code[splitIndex].second = code.length;
            }
        }
        var end = code.length;
        var jumpIndex = 0;
        while (jumpIndex < endJumps.length) {
            code[endJumps[jumpIndex++]].target = end;
        }
    }

    function compileAtom(node, code, compiler) {
        if (node.kind === "group") {
            if (node.capture > 0) {
                emit(code, {opcode: RX_SAVE_START, capture: node.capture});
            }
            compileAlternatives(node.alternatives, code, compiler);
            if (node.capture > 0) {
                emit(code, {opcode: RX_SAVE_END, capture: node.capture});
            }
        } else if (node.kind === "lookahead") {
            var lookCode = [];
            compileAlternatives(node.alternatives, lookCode, compiler);
            emit(lookCode, {opcode: RX_MATCH});
            var lookProgram = {code: lookCode, stateSlots: 0, workspace: null};
            compiler.programs.push(lookProgram);
            emit(code, {opcode: RX_LOOKAHEAD, program: lookProgram,
                        positive: node.positive});
        } else {
            var opcodes = {literal: RX_LITERAL, dot: RX_DOT,
                "class": RX_CLASS, classEscape: RX_CLASS_ESCAPE,
                start: RX_START, end: RX_END, boundary: RX_BOUNDARY,
                backref: RX_BACKREF};
            emit(code, {opcode: opcodes[node.kind], node: node});
        }
    }

    function compilePiece(piece, code, compiler, followingPiece) {
        /* The overwhelmingly common case is an unquantified atom. Lower it
         * directly: routing every literal and assertion through the generic
         * repeat machine added four dispatches, two state slots, and much
         * larger backtracking snapshots without changing its meaning. */
        if (piece.minimum === 1 && piece.maximum === 1) {
            compileAtom(piece.atom, code, compiler);
            return;
        }
        var simpleKind = piece.atom.kind;
        if (simpleKind === "literal" || simpleKind === "dot" ||
            simpleKind === "class" || simpleKind === "classEscape") {
            var simplePredicate = simpleKind === "class" ?
                compileClassPredicate(piece.atom) : piece.atom;
            var stopText = null;
            if (simpleKind === "class" && piece.atom.invert &&
                piece.atom.terms.length === 1 &&
                piece.atom.terms[0].kind === "literal") {
                stopText = String.fromCharCode(piece.atom.terms[0].code);
            }
            /* A greedy character repeat cannot give back a character to a
             * following mandatory literal that it cannot consume. Prove
             * disjointness for both flag modes because compiled programs
             * are shared across RegExp instances. No captures/assertions
             * are crossed, and lazy repeats keep their ordinary choices. */
            var backtrack = true;
            if (piece.greedy && followingPiece && followingPiece.minimum > 0 &&
                followingPiece.atom.kind === "literal") {
                var predicate = simplePredicate;
                var followingCode = followingPiece.atom.code;
                backtrack = firstCharacterMatches([predicate], followingCode, false) ||
                    firstCharacterMatches([predicate], followingCode, true);
            }
            emit(code, {opcode: RX_SIMPLE_REPEAT, node: piece.atom,
                predicate: simplePredicate,
                stopText: stopText,
                backtrack: backtrack,
                constantResult: simpleKind === "class" ? simplePredicate.constantResult : null,
                minimum: piece.minimum, maximum: piece.maximum,
                greedy: piece.greedy});
            return;
        }
        var countSlot = compiler.nextStateSlot++;
        var positionSlot = compiler.nextStateSlot++;
        var initialize = emit(code, {opcode: RX_REPEAT_INIT,
                                     countSlot: countSlot});
        var decide = emit(code, {opcode: RX_REPEAT_DECIDE,
            countSlot: countSlot, minimum: piece.minimum,
            maximum: piece.maximum, greedy: piece.greedy,
            body: 0, exit: 0});
        code[initialize].target = decide;
        code[decide].body = code.length;
        var firstCapture = 0, captureLimit = 0;
        if (simpleKind === "group" || simpleKind === "lookahead") {
            firstCapture = piece.atom.firstCapture;
            captureLimit = piece.atom.captureLimit;
        }
        emit(code, {opcode: RX_REPEAT_MARK, positionSlot: positionSlot,
            firstCapture: firstCapture, captureLimit: captureLimit});
        compileAtom(piece.atom, code, compiler);
        emit(code, {opcode: RX_REPEAT_NEXT, countSlot: countSlot,
            positionSlot: positionSlot, decide: decide, exit: 0});
        var exit = code.length;
        code[decide].exit = exit;
        code[code.length - 1].exit = exit;
    }

    function compileSequence(pieces, code, compiler) {
        var index = 0;
        while (index < pieces.length) {
            var piece = pieces[index];
            if (piece.minimum === 1 && piece.maximum === 1 &&
                piece.atom.kind === "literal") {
                var literalRun = "";
                while (index < pieces.length) {
                    piece = pieces[index];
                    if (piece.minimum !== 1 || piece.maximum !== 1 ||
                        piece.atom.kind !== "literal") break;
                    literalRun += String.fromCharCode(piece.atom.code);
                    index++;
                }
                emit(code, {opcode: RX_LITERAL_RUN, text: literalRun});
            } else {
                compilePiece(piece, code, compiler, pieces[index + 1]);
                index++;
            }
        }
    }

    function patternStartMetadata(parsed) {
        var anchored = true;
        var firstLiteralCode = -1;
        var literalKnown = true;
        var commonPrefix = null;
        var branchIndex = 0;
        while (branchIndex < parsed.alternatives.length) {
            var pieces = parsed.alternatives[branchIndex++];
            var pieceIndex = 0;
            var branchAnchored = false;
            if (pieceIndex < pieces.length && pieces[pieceIndex].minimum > 0 &&
                pieces[pieceIndex].atom.kind === "start") {
                branchAnchored = true;
                pieceIndex++;
            }
            if (!branchAnchored) anchored = false;
            var branchPrefix = "";
            var prefixIndex = pieceIndex;
            while (prefixIndex < pieces.length) {
                var prefixPiece = pieces[prefixIndex];
                if (prefixPiece.minimum !== 1 ||
                    prefixPiece.maximum !== 1) break;
                if (prefixPiece.atom.kind === "group") {
                    /* Capturing does not consume an extra character. A
                     * mandatory group's common literal prefix is also a
                     * prefix of this branch. Stop at the group boundary:
                     * its remaining alternatives need not have fixed length. */
                    var groupPrefix = patternStartMetadata(
                        prefixPiece.atom).leadingLiteral;
                    if (groupPrefix) branchPrefix += groupPrefix;
                    break;
                }
                if (prefixPiece.atom.kind !== "literal") break;
                branchPrefix += String.fromCharCode(prefixPiece.atom.code);
                prefixIndex++;
            }
            if (commonPrefix === null) {
                commonPrefix = branchPrefix;
            } else {
                var commonLength = commonPrefix.length;
                if (branchPrefix.length < commonLength) {
                    commonLength = branchPrefix.length;
                }
                var commonIndex = 0;
                while (commonIndex < commonLength &&
                       commonPrefix.charCodeAt(commonIndex) ===
                           branchPrefix.charCodeAt(commonIndex)) {
                    commonIndex++;
                }
                commonPrefix = commonPrefix.substring(0, commonIndex);
            }
            if (pieceIndex >= pieces.length ||
                pieces[pieceIndex].minimum <= 0 ||
                pieces[pieceIndex].atom.kind !== "literal") {
                literalKnown = false;
            } else if (firstLiteralCode < 0) {
                firstLiteralCode = pieces[pieceIndex].atom.code;
            } else if (firstLiteralCode !== pieces[pieceIndex].atom.code) {
                literalKnown = false;
            }
        }
        if (!literalKnown) firstLiteralCode = -1;
        if (!commonPrefix) commonPrefix = null;
        else firstLiteralCode = commonPrefix.charCodeAt(0);
        return {anchored: anchored, firstLiteralCode: firstLiteralCode,
                leadingLiteral: commonPrefix};
    }

    /* A conservative FIRST set avoids starting the backtracker at positions
     * that cannot match. A nullable or unknown branch disables this filter;
     * assertions are left to the matcher, never evaluated speculatively. */
    function firstPredicates(alternatives) {
        var predicates = [];
        for (var branch = 0; branch < alternatives.length; branch++) {
            var pieces = alternatives[branch];
            var required = false;
            for (var index = 0; index < pieces.length; index++) {
                var piece = pieces[index], atom = piece.atom;
                if (atom.kind === "start" || atom.kind === "end" ||
                    atom.kind === "boundary" || atom.kind === "lookahead") continue;
                if (piece.maximum === 0) continue;
                if (atom.kind === "group") {
                    var nested = firstPredicates(atom.alternatives);
                    if (nested === null) return null;
                    for (var child = 0; child < nested.length; child++) {
                        predicates.push(nested[child]);
                    }
                } else if (atom.kind === "class") {
                    predicates.push(compileClassPredicate(atom));
                } else if (atom.kind === "literal" || atom.kind === "dot" ||
                           atom.kind === "classEscape") {
                    predicates.push(atom);
                } else return null;
                if (piece.minimum > 0) {
                    required = true;
                    break;
                }
            }
            if (!required) return null;
        }
        return predicates;
    }

    function firstCharacterMatches(predicates, code, ignoreCase) {
        for (var index = 0; index < predicates.length; index++) {
            var atom = predicates[index];
            if (atom.kind === "literal") {
                if (ignoreCase ? lowerAscii(code) === lowerAscii(atom.code) :
                                 code === atom.code) return true;
            } else if (atom.kind === "class") {
                if (classMatches(atom, code, ignoreCase)) return true;
            } else if (atom.kind === "classEscape") {
                if (classEscape(atom.name, code)) return true;
            } else if (code !== 10 && code !== 13 && code !== 8232 && code !== 8233) {
                return true;
            }
        }
        return false;
    }

    /* Convert the convenient compiler objects into a compact structure of
     * arrays. The matcher keeps these arrays in locals, so one dispatch does
     * not repeatedly resolve fields on an instruction object. Six integer
     * operands cover the largest instruction; nodeData is used only by the
     * few operations that genuinely need a class or nested program object. */
    function packProgram(program) {
        var source = program.code;
        var packed = new Int32Array(source.length * RX_INSTRUCTION_WORDS);
        var nodeData = [];
        var index = 0;
        while (index < source.length) {
            var instruction = source[index];
            var opcode = instruction.opcode;
            var base = index * RX_INSTRUCTION_WORDS;
            packed[base] = opcode;
            nodeData[index] = instruction.node || instruction.program ||
                instruction.text || null;
            if (opcode === RX_CLASS) {
                nodeData[index] = compileClassPredicate(instruction.node);
            }
            if (opcode === RX_SPLIT) {
                packed[base + 1] = instruction.first;
                packed[base + 2] = instruction.second;
            } else if (opcode === RX_JUMP) {
                packed[base + 1] = instruction.target;
            } else if (opcode === RX_REPEAT_INIT) {
                packed[base + 1] = instruction.countSlot;
                packed[base + 2] = instruction.target;
            } else if (opcode === RX_REPEAT_DECIDE) {
                packed[base + 1] = instruction.countSlot;
                packed[base + RX_REPEAT_MINIMUM_OPERAND] = instruction.minimum;
                packed[base + 3] = instruction.maximum;
                packed[base + 4] = instruction.greedy ? 1 : 0;
                packed[base + 5] = instruction.body;
                packed[base + 6] = instruction.exit;
            } else if (opcode === RX_REPEAT_MARK) {
                packed[base + 1] = instruction.positionSlot;
                packed[base + RX_REPEAT_FIRST_CAPTURE_OPERAND] = instruction.firstCapture;
                packed[base + RX_REPEAT_CAPTURE_LIMIT_OPERAND] = instruction.captureLimit;
            } else if (opcode === RX_REPEAT_NEXT) {
                packed[base + 1] = instruction.countSlot;
                packed[base + 2] = instruction.positionSlot;
                packed[base + 3] = instruction.decide;
                packed[base + 4] = instruction.exit;
            } else if (opcode === RX_SAVE_START || opcode === RX_SAVE_END) {
                packed[base + 1] = instruction.capture;
            } else if (opcode === RX_LOOKAHEAD) {
                packed[base + 1] = instruction.positive ? 1 : 0;
            } else if (opcode === RX_LITERAL) {
                packed[base + 1] = instruction.node.code;
            } else if (opcode === RX_SIMPLE_REPEAT) {
                packed[base + 1] = instruction.minimum;
                packed[base + 2] = instruction.maximum;
                packed[base + 3] = instruction.greedy ? 1 : 0;
                packed[base + RX_SIMPLE_REPEAT_BACKTRACK_OPERAND] = instruction.backtrack ? 1 : 0;
                nodeData[index] = {atom: instruction.predicate,
                    stopText: instruction.stopText,
                    constantResult: instruction.constantResult};
            } else if (opcode === RX_BACKREF) {
                packed[base + 1] = instruction.node.capture;
            } else if (opcode === RX_BOUNDARY) {
                packed[base + 1] = instruction.node.invert ? 1 : 0;
            }
            index++;
        }
        program.packedCode = packed;
        program.nodeData = nodeData;
        program.code = null;
    }

    function compilePattern(parsed) {
        var compiler = {nextStateSlot: parsed.captures * 2 + 2, programs: []};
        var code = [];
        var startMetadata = patternStartMetadata(parsed);
        compileAlternatives(parsed.alternatives, code, compiler);
        emit(code, {opcode: RX_MATCH});
        /* A capture-free literal has no backtracking or assertion state.
         * Preserve that fact in the compiled program instead of rebuilding
         * a matcher workspace at every occurrence in a global search. */
        var literalText = null;
        if (parsed.captures === 0) {
            if (code.length === 1) literalText = "";
            else if (code.length === 2) {
                if (code[0].opcode === RX_LITERAL) {
                    literalText = String.fromCharCode(code[0].node.code);
                } else if (code[0].opcode === RX_LITERAL_RUN) {
                    literalText = code[0].text;
                }
            }
        }
        var program = {code: code, captures: parsed.captures,
                literalText: literalText,
                firstPredicates: firstPredicates(parsed.alternatives),
                stateSlots: compiler.nextStateSlot,
                anchored: startMetadata.anchored,
                firstLiteralCode: startMetadata.firstLiteralCode,
                leadingLiteral: startMetadata.leadingLiteral ||
                    (startMetadata.firstLiteralCode < 0 ? null :
                     String.fromCharCode(startMetadata.firstLiteralCode)),
                workspace: null};
        compiler.programs.push(program);
        var programIndex = 0;
        while (programIndex < compiler.programs.length) {
            var compiledProgram = compiler.programs[programIndex++];
            compiledProgram.stateSlots = compiler.nextStateSlot;
            packProgram(compiledProgram);
        }
        return program;
    }

    function makeMatcherWorkspace(stateSlots) {
        var stackCapacity = 16;
        var emptyState = new Int32Array(stateSlots);
        for (var index = 0; index < stateSlots; index++) emptyState[index] = -1;
        return {state: new Int32Array(stateSlots),
                emptyState: emptyState, snapshots: [],
                stackPc: new Int32Array(stackCapacity),
                stackPosition: new Int32Array(stackCapacity),
                stackStep: new Int32Array(stackCapacity),
                stackEnd: new Int32Array(stackCapacity),
                stackState: new Int32Array(stackCapacity * stateSlots)};
    }

    function growMatcherWorkspace(workspace, stateSlots) {
        var oldCapacity = workspace.stackPc.length;
        var newCapacity = oldCapacity ? oldCapacity * 2 : 16;
        var newPc = new Int32Array(newCapacity);
        var newPosition = new Int32Array(newCapacity);
        var newStep = new Int32Array(newCapacity);
        var newEnd = new Int32Array(newCapacity);
        var newState = new Int32Array(newCapacity * stateSlots);
        setTypedArray(newPc, workspace.stackPc);
        setTypedArray(newPosition, workspace.stackPosition);
        setTypedArray(newStep, workspace.stackStep);
        setTypedArray(newEnd, workspace.stackEnd);
        setTypedArray(newState, workspace.stackState);
        workspace.stackPc = newPc;
        workspace.stackPosition = newPosition;
        workspace.stackStep = newStep;
        workspace.stackEnd = newEnd;
        workspace.stackState = newState;
        workspace.snapshots = [];
    }

    /* A row view is reusable until the backing grows. Saving/restoring the
     * row uses the ordinary bulk typed-array operation, not a guest loop for
     * every capture slot. Views keep their backing alive through normal GC. */
    function matcherSnapshot(workspace, depth, stateSlots) {
        var snapshot = workspace.snapshots[depth];
        if (!snapshot) {
            var offset = depth * stateSlots;
            snapshot = subarrayTypedArray(workspace.stackState, offset, offset + stateSlots);
            workspace.snapshots[depth] = snapshot;
        }
        return snapshot;
    }

    function runPattern(program, machine, start, initialState) {
        var packedCode = program.packedCode;
        var nodeData = program.nodeData;
        var stateSlots = program.stateSlots;
        var input = machine.input;
        var inputLength = input.length;
        var ignoreCase = machine.ignoreCase;
        var multiline = machine.multiline;
        var pc = 0;
        var position = start;
        var workspace = program.workspace;
        if (!workspace) {
            workspace = makeMatcherWorkspace(stateSlots);
            program.workspace = workspace;
        }
        var state = workspace.state;
        setTypedArray(state, initialState || workspace.emptyState);
        var stackPc = workspace.stackPc;
        var stackPosition = workspace.stackPosition;
        var stackStep = workspace.stackStep;
        var stackEnd = workspace.stackEnd;
        var stackCapacity = stackPc.length;
        var stackDepth = 0;

        while (true) {
            var instructionBase = pc * RX_INSTRUCTION_WORDS;
            var opcode = packedCode[instructionBase];
            var node = nodeData[pc];
            var matched = true;
            var characterCode;
            if (opcode === RX_MATCH) {
                return {position: position, state: state};
            } else if (opcode === RX_SPLIT) {
                if (stackDepth >= stackCapacity) {
                    growMatcherWorkspace(workspace, stateSlots);
                    stackPc = workspace.stackPc;
                    stackPosition = workspace.stackPosition;
                    stackStep = workspace.stackStep;
                    stackEnd = workspace.stackEnd;
                    stackCapacity = stackPc.length;
                }
                stackPc[stackDepth] = packedCode[instructionBase + 2];
                stackPosition[stackDepth] = position;
                stackStep[stackDepth] = 0;
                setTypedArray(matcherSnapshot(workspace, stackDepth, stateSlots), state);
                stackDepth++;
                pc = packedCode[instructionBase + 1];
                continue;
            } else if (opcode === RX_JUMP) {
                pc = packedCode[instructionBase + 1];
                continue;
            } else if (opcode === RX_REPEAT_INIT) {
                state[packedCode[instructionBase + 1]] = 0;
                pc = packedCode[instructionBase + 2];
                continue;
            } else if (opcode === RX_REPEAT_DECIDE) {
                var repeatCount = state[packedCode[instructionBase + 1]];
                if (repeatCount < packedCode[instructionBase + RX_REPEAT_MINIMUM_OPERAND]) {
                    pc = packedCode[instructionBase + 5];
                } else if (packedCode[instructionBase + 3] >= 0 &&
                           repeatCount >= packedCode[instructionBase + 3]) {
                    pc = packedCode[instructionBase + 6];
                } else if (packedCode[instructionBase + 4]) {
                    if (stackDepth >= stackCapacity) {
                        growMatcherWorkspace(workspace, stateSlots);
                        stackPc = workspace.stackPc;
                        stackPosition = workspace.stackPosition;
                        stackStep = workspace.stackStep;
                        stackEnd = workspace.stackEnd;
                        stackCapacity = stackPc.length;
                    }
                    stackPc[stackDepth] = packedCode[instructionBase + 6];
                    stackPosition[stackDepth] = position;
                    stackStep[stackDepth] = 0;
                    setTypedArray(matcherSnapshot(workspace, stackDepth, stateSlots), state);
                    stackDepth++;
                    pc = packedCode[instructionBase + 5];
                } else {
                    if (stackDepth >= stackCapacity) {
                        growMatcherWorkspace(workspace, stateSlots);
                        stackPc = workspace.stackPc;
                        stackPosition = workspace.stackPosition;
                        stackStep = workspace.stackStep;
                        stackEnd = workspace.stackEnd;
                        stackCapacity = stackPc.length;
                    }
                    stackPc[stackDepth] = packedCode[instructionBase + 5];
                    stackPosition[stackDepth] = position;
                    stackStep[stackDepth] = 0;
                    setTypedArray(matcherSnapshot(workspace, stackDepth, stateSlots), state);
                    stackDepth++;
                    pc = packedCode[instructionBase + 6];
                }
                continue;
            } else if (opcode === RX_REPEAT_MARK) {
                state[packedCode[instructionBase + 1]] = position;
                /* ES5 RepeatMatcher clears all captures belonging to the
                 * atom before each iteration. Existing choice snapshots
                 * restore the previous iteration if this attempt fails. */
                var clearCapture = packedCode[instructionBase +
                    RX_REPEAT_FIRST_CAPTURE_OPERAND] * RX_CAPTURE_STATE_WORDS;
                var captureLimit = packedCode[instructionBase +
                    RX_REPEAT_CAPTURE_LIMIT_OPERAND] * RX_CAPTURE_STATE_WORDS;
                while (clearCapture < captureLimit) {
                    state[clearCapture++] = RX_CAPTURE_UNMATCHED;
                }
                pc++;
                continue;
            } else if (opcode === RX_REPEAT_NEXT) {
                var countSlot = packedCode[instructionBase + 1];
                var decidePC = packedCode[instructionBase + 3];
                var requiredRepeats = packedCode[
                    decidePC * RX_INSTRUCTION_WORDS + RX_REPEAT_MINIMUM_OPERAND];
                /* RepeatMatcher rejects an optional empty iteration. Treat
                 * it as a failed path so backtracking restores the captures
                 * from before that iteration, not an accepted empty capture.
                 * Required empty iterations still count toward the minimum. */
                if (state[packedCode[instructionBase + 2]] === position &&
                    state[countSlot] >= requiredRepeats) {
                    matched = false;
                } else {
                    state[countSlot]++;
                    pc = decidePC;
                    continue;
                }
            } else if (opcode === RX_SAVE_START) {
                state[packedCode[instructionBase + 1] * 2] = position;
                pc++;
                continue;
            } else if (opcode === RX_SAVE_END) {
                state[packedCode[instructionBase + 1] * 2 + 1] = position;
                pc++;
                continue;
            } else if (opcode === RX_LOOKAHEAD) {
                var look = runPattern(
                    node, machine, position, state);
                if (!!look === !!packedCode[instructionBase + 1]) {
                    if (packedCode[instructionBase + 1]) {
                        setTypedArray(state, look.state);
                    }
                    pc++;
                    continue;
                }
                matched = false;
            } else if (opcode === RX_START) {
                matched = position === 0 || multiline && position > 0 &&
                    (input.charCodeAt(position - 1) === 10 ||
                     input.charCodeAt(position - 1) === 13);
            } else if (opcode === RX_END) {
                matched = position === inputLength || multiline &&
                    (input.charCodeAt(position) === 10 ||
                     input.charCodeAt(position) === 13);
            } else if (opcode === RX_BOUNDARY) {
                var before = position > 0 && word(input.charCodeAt(position - 1));
                var after = position < inputLength &&
                    word(input.charCodeAt(position));
                matched = (before !== after) !==
                    !!packedCode[instructionBase + 1];
            } else if (opcode === RX_BACKREF) {
                var captureSlot = packedCode[instructionBase + 1] * 2;
                var captureStart = state[captureSlot];
                var captureEnd = state[captureSlot + 1];
                if (captureStart >= 0 && captureEnd >= 0) {
                    var captureLength = captureEnd - captureStart;
                    matched = position + captureLength <= inputLength;
                    var captureOffset = 0;
                    while (matched && captureOffset < captureLength) {
                        var leftCode = input.charCodeAt(captureStart + captureOffset);
                        var rightCode = input.charCodeAt(position + captureOffset);
                        if (ignoreCase) {
                            leftCode = lowerAscii(leftCode);
                            rightCode = lowerAscii(rightCode);
                        }
                        matched = leftCode === rightCode;
                        captureOffset++;
                    }
                    if (matched) position += captureLength;
                }
            } else if (opcode === RX_LITERAL_RUN) {
                var literalLength = node.length;
                matched = position + literalLength <= inputLength;
                var literalOffset = 0;
                while (matched && literalOffset < literalLength) {
                    var actualLiteralCode =
                        input.charCodeAt(position + literalOffset);
                    var expectedLiteralCode = node.charCodeAt(literalOffset);
                    if (ignoreCase) {
                        actualLiteralCode = lowerAscii(actualLiteralCode);
                        expectedLiteralCode = lowerAscii(expectedLiteralCode);
                    }
                    matched = actualLiteralCode === expectedLiteralCode;
                    literalOffset++;
                }
                if (matched) position += literalLength;
            } else if (opcode === RX_SIMPLE_REPEAT) {
                var repeatStopText = node.stopText;
                var repeatConstantResult = node.constantResult;
                node = node.atom;
                var repeatMinimum = packedCode[instructionBase + 1];
                var repeatMaximum = packedCode[instructionBase + 2];
                var repeatStart = position;
                var simpleCount = 0;
                var simpleCanContinue = true;
                if (repeatConstantResult !== null) {
                    if (repeatConstantResult) {
                        var available = inputLength - position;
                        simpleCount = repeatMaximum < 0 || repeatMaximum > available ?
                            available : repeatMaximum;
                        position += simpleCount;
                    }
                    simpleCanContinue = false;
                }
                /* An unbounded complement of one literal ends at its next
                 * occurrence. Use the ordinary string search primitive,
                 * rather than interpreting a class for every input character.
                 * Bounded repeats retain the loop so a short bound never
                 * causes a search through the rest of a large input. */
                if (simpleCanContinue && repeatMaximum < 0 && repeatStopText !== null && !ignoreCase) {
                    var repeatEnd = input.indexOf(repeatStopText, position);
                    if (repeatEnd < 0) repeatEnd = inputLength;
                    simpleCount = repeatEnd - position;
                    position = repeatEnd;
                    simpleCanContinue = false;
                }
                while (simpleCanContinue && position < inputLength &&
                       (repeatMaximum < 0 ||
                        simpleCount < repeatMaximum)) {
                    var simpleCode = input.charCodeAt(position);
                    var simpleMatched = true;
                    if (node.kind === "literal") {
                        var simpleExpected = node.code;
                        if (ignoreCase) {
                            simpleCode = lowerAscii(simpleCode);
                            simpleExpected = lowerAscii(simpleExpected);
                        }
                        simpleMatched = simpleCode === simpleExpected;
                    } else if (node.kind === "dot") {
                        simpleMatched = simpleCode !== 10 &&
                            simpleCode !== 13 && simpleCode !== 8232 &&
                            simpleCode !== 8233;
                    } else if (node.kind === "class") {
                        simpleMatched = classMatches(
                            node, simpleCode, ignoreCase);
                    } else {
                        simpleMatched = classEscape(node.name, simpleCode);
                    }
                    if (simpleMatched) {
                        position++;
                        simpleCount++;
                    } else simpleCanContinue = false;
                }
                if (simpleCount < repeatMinimum) {
                    matched = false;
                } else {
                    var alternativeCount = packedCode[instructionBase + RX_SIMPLE_REPEAT_BACKTRACK_OPERAND] ?
                        simpleCount - repeatMinimum : 0;
                    if (alternativeCount > 0 && stackDepth >= stackCapacity) {
                        growMatcherWorkspace(workspace, stateSlots);
                        stackPc = workspace.stackPc;
                        stackPosition = workspace.stackPosition;
                        stackStep = workspace.stackStep;
                        stackEnd = workspace.stackEnd;
                        stackCapacity = stackPc.length;
                    }
                    /* A simple atom cannot change capture state. Keep one
                     * snapshot and a range of retry positions, rather than
                     * eagerly pushing one frame for every consumed character.
                     * Backtracking advances the range in greedy/lazy order. */
                    if (alternativeCount > 0) {
                        setTypedArray(matcherSnapshot(workspace, stackDepth, stateSlots), state);
                        stackPc[stackDepth] = pc + 1;
                        if (packedCode[instructionBase + 3]) {
                            stackPosition[stackDepth] = repeatStart + simpleCount - 1;
                            stackStep[stackDepth] = -1;
                            stackEnd[stackDepth] = repeatStart + repeatMinimum;
                        } else {
                            stackPosition[stackDepth] = repeatStart + repeatMinimum + 1;
                            stackStep[stackDepth] = 1;
                            stackEnd[stackDepth] = repeatStart + simpleCount;
                        }
                        stackDepth++;
                    }
                    if (!packedCode[instructionBase + 3]) {
                        position = repeatStart + repeatMinimum;
                    }
                    pc++;
                    continue;
                }
            } else {
                matched = position < inputLength;
                if (matched) {
                    characterCode = input.charCodeAt(position);
                    if (opcode === RX_DOT) {
                        matched = characterCode !== 10 && characterCode !== 13 &&
                            characterCode !== 8232 && characterCode !== 8233;
                    } else if (opcode === RX_CLASS) {
                        matched = classMatches(node, characterCode,
                                               ignoreCase);
                    } else if (opcode === RX_CLASS_ESCAPE) {
                        matched = classEscape(node.name, characterCode);
                    } else {
                        var expectedCode =
                            packedCode[instructionBase + 1];
                        if (ignoreCase) {
                            characterCode = lowerAscii(characterCode);
                            expectedCode = lowerAscii(expectedCode);
                        }
                        matched = characterCode === expectedCode;
                    }
                    if (matched) position++;
                }
            }
            if (matched) pc++;
            else {
                if (stackDepth === 0) return null;
                stackDepth--;
                pc = stackPc[stackDepth];
                position = stackPosition[stackDepth];
                setTypedArray(state, matcherSnapshot(workspace, stackDepth, stateSlots));
                var retryStep = stackStep[stackDepth];
                if (retryStep !== 0 && position !== stackEnd[stackDepth]) {
                    stackPosition[stackDepth] = position + retryStep;
                    stackDepth++;
                }
            }
        }
    }

    var PATTERN_CACHE_LIMIT = 256;
    var patternSources = [];
    var patternEntries = [];
    var patternNext = 0;
    var mostRecentPatternSource = null;
    var mostRecentPatternEntry = null;

    function validatedPattern(source) {
        if (source === mostRecentPatternSource && mostRecentPatternEntry) {
            return mostRecentPatternEntry;
        }
        var index = 0;
        while (index < patternSources.length) {
            if (patternSources[index] === source) {
                mostRecentPatternSource = source;
                mostRecentPatternEntry = patternEntries[index];
                return mostRecentPatternEntry;
            }
            index++;
        }
        var entry = {syntax: new Parser(source).parse(), program: null};
        if (patternSources.length < PATTERN_CACHE_LIMIT) {
            patternSources.push(source);
            patternEntries.push(entry);
        } else {
            patternSources[patternNext] = source;
            patternEntries[patternNext] = entry;
            patternNext++;
            if (patternNext === PATTERN_CACHE_LIMIT) {
                patternNext = 0;
            }
        }
        mostRecentPatternSource = source;
        mostRecentPatternEntry = entry;
        return entry;
    }

    function compiledPattern(source) {
        var entry = validatedPattern(source);
        if (entry.program === null) {
            entry.program = compilePattern(entry.syntax);
            /* The execution plan owns its required predicates. Do not keep
             * a second complete syntax tree after successful lowering. */
            entry.syntax = null;
        }
        return entry.program;
    }

    /* The private constructor entry receives `this === true` for Construct
     * and false for Call. All conversions/validation execute as guest code;
     * the captured factory only allocates an already validated pattern. */
    var constructRegExp = this.__guestRegExpConstructor = function (pattern, flags) {
        "use strict";
        if (isRegExp(pattern)) {
            if (flags !== undefined) throw new TypeErrorConstructor("flags supplied with a RegExp pattern");
            if (this === false) return pattern;
            flags = regexpFlags(pattern, false);
            pattern = pattern.source;
        } else {
            pattern = pattern === undefined ? "" : convertString(pattern);
            flags = flags === undefined ? "" : convertString(flags);
        }
        Parser.validateFlags(flags);
        /* Validate at construction, but defer execution plans/workspaces
         * until the pattern is actually used. Canonicalize empty source as
         * the native factory does, so construction and execution share it. */
        validatedPattern(pattern === "" ? "(?:)" : pattern);
        return makeRegExp(pattern, flags);
    };

    this.__guestRegExpCompile = function (pattern, flags) {
        "use strict";
        requireRegExp(this);
        var replacement = call(constructRegExp, true, pattern, flags);
        if (!replaceRegExpContents(this, replacement)) {
            throw new TypeErrorConstructor("invalid RegExp recompilation receiver");
        }
        /* Like the established shell behavior, pattern publication precedes
         * the strict lastIndex write. A frozen lastIndex can reject that write
         * without undoing the new pattern. All callbacks/conversions precede
         * the allocation-free internal-slot publication above. */
        this.lastIndex = 0;
        return this;
    };

    function execute(regexp, value) {
        "use strict";
        requireRegExp(regexp);
        var input = convertString(value);
        /* ES5.1 converts lastIndex even for non-global expressions, after
         * converting the input and before deciding whether to use the index.
         * Both conversions may execute guest code or throw. */
        var start = convertInteger(regexp.lastIndex);
        /* Plans are keyed by the current source, not receiver identity:
         * legacy compile can replace its source between executions. The
         * active execution still owns its plan/workspace across callbacks. */
        var parsed = compiledPattern(regexp.source);
        var global = !!regexp.global;
        if (!global) start = 0;
        else if (start < 0 || start > input.length) {
            regexp.lastIndex = 0;
            return null;
        }
        if (parsed.literalText !== null && !regexp.ignoreCase) {
            var literalStart = input.indexOf(parsed.literalText, start);
            if (literalStart < 0) {
                if (global) regexp.lastIndex = 0;
                return null;
            }
            var literalMatch = [parsed.literalText];
            literalMatch.index = literalStart;
            literalMatch.input = input;
            if (global) regexp.lastIndex = literalStart + parsed.literalText.length;
            return rememberMatch(literalMatch, input);
        }
        var machine = {input: input, ignoreCase: !!regexp.ignoreCase,
                       multiline: !!regexp.multiline};
        while (start <= input.length) {
            if (parsed.anchored && !machine.multiline && start > 0) break;
            if (parsed.firstLiteralCode >= 0 && !machine.ignoreCase) {
                start = input.indexOf(parsed.leadingLiteral, start);
                if (start < 0) break;
            }
            if (parsed.firstLiteralCode >= 0 && machine.ignoreCase &&
                start < input.length) {
                var candidateCode = input.charCodeAt(start);
                var requiredCode = parsed.firstLiteralCode;
                candidateCode = lowerAscii(candidateCode);
                requiredCode = lowerAscii(requiredCode);
                if (candidateCode !== requiredCode) {
                    start++;
                    continue;
                }
            }
            if (parsed.firstLiteralCode < 0 && parsed.firstPredicates &&
                (start === input.length || !firstCharacterMatches(
                    parsed.firstPredicates, input.charCodeAt(start), machine.ignoreCase))) {
                start++;
                continue;
            }
            var result = runPattern(parsed, machine, start, null);
            if (result) {
                var match = [];
                match[0] = input.substring(start, result.position);
                var capture = 1;
                while (capture <= parsed.captures) {
                    var captureStart = result.state[capture * 2];
                    var captureEnd = result.state[capture * 2 + 1];
                    match[capture] = captureStart < 0 ? undefined :
                        input.substring(captureStart, captureEnd);
                    capture++;
                }
                match.index = start;
                match.input = input;
                if (global) regexp.lastIndex = result.position;
                return rememberMatch(match, input);
            }
            start++;
        }
        if (global) regexp.lastIndex = 0;
        return null;
    }

    var guestExec = function (value) {
        "use strict";
        return execute(this, value);
    };
    var guestTest = function (value) {
        "use strict";
        return execute(this, value) !== null;
    };

    var guestToString = function () {
        "use strict";
        requireRegExp(this);
        return "/" + this.source + "/" + regexpFlags(this, false);
    };

    function regexpFlags(regexp, forceGlobal) {
        var flags = "";
        if (regexp.global || forceGlobal) flags += "g";
        if (regexp.ignoreCase) flags += "i";
        if (regexp.multiline) flags += "m";
        return flags;
    }

    function asRegExp(value, forceGlobal) {
        if (isRegExp(value)) {
            if (!forceGlobal) return value;
            return new RegExpConstructor(value.source, regexpFlags(value, true));
        }
        return new RegExpConstructor(value,
                          forceGlobal ? "g" : "");
    }

    function advanceEmptyMatch(regexp, match, inputLength) {
        if (match[0] !== "") return false;
        if (regexp.lastIndex > inputLength) return true;
        regexp.lastIndex = convertNumber(regexp.lastIndex) + 1;
        return false;
    }

    var guestStringMatch = function (value) {
        "use strict";
        var input = stringReceiver(this);
        var regexp = asRegExp(value, false);
        if (!regexp.global) return execute(regexp, input);
        regexp.lastIndex = 0;
        var matches = [];
        var match;
        while ((match = execute(regexp, input)) !== null) {
            matches.push(match[0]);
            if (advanceEmptyMatch(regexp, match, input.length)) break;
        }
        regexp.lastIndex = 0;
        return matches.length ? matches : null;
    };

    function replacementText(template, match, input) {
        template = convertString(template);
        var output = "";
        var index = 0;
        while (index < template.length) {
            var character = template.charAt(index++);
            if (character !== "$" || index >= template.length) {
                output = concatStrings(output, character);
                continue;
            }
            var marker = template.charAt(index);
            if (marker === "$") {
                output = concatStrings(output, "$");
                index++;
            } else if (marker === "&") {
                output = concatStrings(output, match[0]);
                index++;
            } else if (marker === "`") {
                output = concatStrings(output, input.substring(0, match.index));
                index++;
            } else if (marker === "'") {
                output = concatStrings(output, input.substring(match.index + match[0].length));
                index++;
            } else {
                var first = marker.charCodeAt(0) - 48;
                if (first < 0 || first > 9) {
                    output = concatStrings(output, "$");
                    continue;
                }
                var capture = first;
                var consumed = 1;
                if (index + 1 < template.length) {
                    var second = template.charCodeAt(index + 1) - 48;
                    var combined = capture * 10 + second;
                    if (second >= 0 && second <= 9 && combined > 0 &&
                        combined < match.length) {
                        capture = combined;
                        consumed = 2;
                    }
                }
                if (capture > 0 && capture < match.length) {
                    if (match[capture] !== undefined) {
                        output = concatStrings(output, match[capture]);
                    }
                    index += consumed;
                } else output = concatStrings(output, "$");
            }
        }
        return output;
    }

    function replacementFor(replacement, match, input) {
        if (typeof replacement === "function") {
            var argumentsList = [];
            var index = 0;
            while (index < match.length) argumentsList.push(match[index++]);
            argumentsList.push(match.index);
            argumentsList.push(input);
            return convertString(call(apply, replacement, undefined, argumentsList));
        }
        return replacementText(replacement, match, input);
    }

    var guestStringReplace = function (searchValue, replacement) {
        "use strict";
        var input = stringReceiver(this);
        var regexpSearch = isRegExp(searchValue);
        var searchText = regexpSearch ? null : convertString(searchValue);
        /* A non-callable replacement is converted once, even with no match.
         * A literal template is immutable and can be shared by every match;
         * rescanning/copying it per match makes long replacements quadratic
         * in interpreted work rather than in the unavoidable output length. */
        var callableReplacement = typeof replacement === "function";
        if (!callableReplacement) replacement = convertString(replacement);
        var expandReplacement = callableReplacement || call(primitiveIndexOf, replacement, "$", 0) >= 0;
        if (!regexpSearch) {
            var position = call(primitiveIndexOf, input, searchText, 0);
            if (position < 0) return input;
            var plainMatch = [searchText];
            plainMatch.index = position;
            plainMatch.input = input;
            return concatStrings(concatStrings(input.substring(0, position),
                expandReplacement ? replacementFor(replacement, plainMatch, input) : replacement),
                input.substring(position + searchText.length));
        }
        var regexp = searchValue;
        var global = !!regexp.global;
        if (global) regexp.lastIndex = 0;
        var output = "";
        var sourcePosition = 0;
        var match, matches = null, matchIndex = 0;
        if (callableReplacement) {
            /* Matching precedes all replacement callbacks. They may change
             * lastIndex, recompile this expression, recurse or throw; none
             * of those actions may restart or alter the selected matches.
             * Literal replacements keep their allocation-light streaming
             * path because they execute no observable replacement callback. */
            matches = [];
            while ((match = execute(regexp, input)) !== null) {
                matches.push(match);
                if (!global || advanceEmptyMatch(regexp, match, input.length)) break;
            }
            if (global) regexp.lastIndex = 0;
        }
        while (true) {
            if (callableReplacement) {
                if (matchIndex === matches.length) break;
                match = matches[matchIndex];
                matches[matchIndex++] = null;
            } else {
                match = execute(regexp, input);
                if (match === null) break;
            }
            output = concatStrings(output, call(substring, input, sourcePosition, match.index));
            output = concatStrings(output,
                expandReplacement ? replacementFor(replacement, match, input) : replacement);
            sourcePosition = match.index + match[0].length;
            if (!callableReplacement) {
                if (!global || advanceEmptyMatch(regexp, match, input.length)) break;
            }
        }
        if (global && !callableReplacement) regexp.lastIndex = 0;
        return concatStrings(output, call(substring, input, sourcePosition));
    };

    function splitLimit(value) {
        if (value === undefined) return 4294967295;
        var number = convertNumber(value);
        if (!(number === number) || number === 0 ||
            number === Infinity || number === -Infinity) return 0;
        number = convertInteger(number);
        number %= 4294967296;
        if (number < 0) number += 4294967296;
        return number;
    }

    var guestStringSplit = function (separator, limitValue) {
        "use strict";
        var input = stringReceiver(this);
        var limit = splitLimit(limitValue);
        var result = [];
        if (limit === 0) return result;
        if (separator === undefined) {
            result.push(input);
            return result;
        }
        if (!isRegExp(separator)) {
            var separatorText = convertString(separator);
            if (separatorText === "") {
                var characterIndex = 0;
                while (characterIndex < input.length && result.length < limit) {
                    result.push(input.charAt(characterIndex++));
                }
                return result;
            }
            var stringStart = 0;
            var stringMatch;
            while (result.length < limit &&
                   (stringMatch = input.indexOf(separatorText, stringStart)) >= 0) {
                result.push(input.substring(stringStart, stringMatch));
                stringStart = stringMatch + separatorText.length;
            }
            if (result.length < limit) result.push(input.substring(stringStart));
            return result;
        }
        var splitter = asRegExp(separator, true);
        splitter.lastIndex = 0;
        /* SplitMatch is attempted only while its start is below the input
         * length. Empty input has its own ES5 case; terminal empty matches
         * must not manufacture another field or capture. */
        if (input.length === 0) {
            if (execute(splitter, input) === null) result.push("");
            return result;
        }
        var sourcePosition = 0;
        var match;
        while (result.length < limit &&
               (match = execute(splitter, input)) !== null) {
            if (match.index === input.length && match[0] === "") break;
            var matchEnd = match.index + match[0].length;
            if (matchEnd === sourcePosition && match[0] === "") {
                if (advanceEmptyMatch(splitter, match, input.length)) break;
                continue;
            }
            result.push(input.substring(sourcePosition, match.index));
            var capture = 1;
            while (capture < match.length && result.length < limit) {
                result.push(match[capture++]);
            }
            sourcePosition = matchEnd;
            if (advanceEmptyMatch(splitter, match, input.length)) break;
        }
        if (result.length < limit) result.push(input.substring(sourcePosition));
        return result;
    };

    var guestStringSearch = function (value) {
        "use strict";
        var regexp = asRegExp(value, false);
        var previousLastIndex = regexp.lastIndex;
        regexp.lastIndex = 0;
        var match = execute(regexp, stringReceiver(this));
        regexp.lastIndex = previousLastIndex;
        return match ? match.index : -1;
    };
    /* The snapshot embedder installs these bytecode functions on the guest
     * RegExp prototype after this bootstrap program returns.  Publishing the
     * functions also keeps this module independent of the bootstrap host: the
     * implementations and every object they retain already live in the guest
     * runtime heap. */
    this.__guestRegExpExec = guestExec;
    this.__guestRegExpTest = guestTest;
    this.__guestRegExpToString = guestToString;
    this.__guestStringMatch = guestStringMatch;
    this.__guestStringReplace = guestStringReplace;
    this.__guestStringSplit = guestStringSplit;
    this.__guestStringSearch = guestStringSearch;
    this.__guestStringTrim = function () {
        "use strict";
        if (this === null || this === undefined) {
            throw new TypeError("String.prototype.trim receiver is null or undefined");
        }
        var text = stringReceiver(this);
        var start = 0, end = text.length;
        while (start < end && white(text.charCodeAt(start))) start++;
        while (end > start && white(text.charCodeAt(end - 1))) end--;
        return text.substring(start, end);
    };
}());
