/* Numeric Date kernel routines. Shared typed IR supplies the field accessors,
 * primitive operations and named constants; no host Date objects are used. */
(function (root) {
    var constants = {
        DATE_MILLISECONDS_PER_DAY: 86400000,
        DATE_MAXIMUM_DAYS: 100000000
    };
    function floorDivideDateIntegerKernel(value, divisor) {
        var quotient = divideI32(value, divisor);
        if (value < 0) {
            if (value % divisor !== 0) quotient = quotient - 1;
        }
        return quotient;
    }

    function dateLeapYearKernel(year) {
        if (year % 4 !== 0) return 0;
        if (year % 100 !== 0) return 1;
        if (year % 400 === 0) return 1;
        return 0;
    }

    function dateDayFromYearKernel(year) {
        /* ES5.1 DayFromYear counts four-century leap days from 1601,
         * not the 1901 base used for century exclusions. Using 1901 in
         * both terms makes real timestamps decode one day late after 2000. */
        return 365 * (year - 1970) +
            floorDivideDateIntegerKernel(year - 1969, 4) -
            floorDivideDateIntegerKernel(year - 1901, 100) +
            floorDivideDateIntegerKernel(year - 1601, 400);
    }

    function dateDaysBeforeMonthKernel(year, month) {
        var result = 0;
        if (month === 1) result = 31;
        else if (month === 2) result = 59;
        else if (month === 3) result = 90;
        else if (month === 4) result = 120;
        else if (month === 5) result = 151;
        else if (month === 6) result = 181;
        else if (month === 7) result = 212;
        else if (month === 8) result = 243;
        else if (month === 9) result = 273;
        else if (month === 10) result = 304;
        else if (month === 11) result = 334;
        if (month > 1) result = result + dateLeapYearKernel(year);
        return result;
    }

    function dateYearFromDayKernel(day) {
        var cycle = floorDivideDateIntegerKernel(day, 146097);
        var year = 1970 + cycle * 400;
        while (day < dateDayFromYearKernel(year)) year = year - 1;
        while (day >= dateDayFromYearKernel(year + 1)) year = year + 1;
        return year;
    }

    function dateMonthFromDayKernel(day, year) {
        var dayWithinYear = day - dateDayFromYearKernel(year);
        var month = 11;
        while (month > 0) {
            if (dayWithinYear >= dateDaysBeforeMonthKernel(year, month)) {
                return month;
            }
            month = month - 1;
        }
        return 0;
    }

    function dateWithinDayUnitKernel(heapBase, state, dateSource,
                                     resultScratch, wholeDays, millisPerUnit) {
        var elapsedCell = engineScratchLeftAddress(heapBase, state);
        var divisorCell = engineScratchRightAddress(heapBase, state);
        store32(elapsedCell, wholeDays);
        store32(divisorCell, 86400000);
        /* The engine's two integer scratch slots are only four bytes apart.
         * Keep the eight-byte intermediate in the result value cell payload,
         * which remains dead until dateIntrinsicKernel publishes its result. */
        storeF64(resultScratch, multiplyF64(
            loadI32F64(elapsedCell), loadI32F64(divisorCell)));
        store32(divisorCell, millisPerUnit);
        var result = toInt32F64(divideF64(
            subtractF64(
                loadNumberF64(dateSource + RecordLayout.VALUE_CELL_LOW,
                              valueCellTag(0, dateSource)),
                loadF64(resultScratch)),
            loadI32F64(divisorCell)));
        return result;
    }

    function dateArgumentIntegerKernel(heapBase, registerAddress,
                                       argumentsVector, index,
                                       defaultValue) {
        if (index >= vectorLength(heapBase, argumentsVector)) {
            return defaultValue;
        }
        var descriptor = vectorCellAddress(heapBase, argumentsVector, index);
        if (valueCellTag(0, descriptor) !== VALUE_TAG_INT32) {
            return MINIMUM_INT32;
        }
        var argumentRegister = valueCellInt32(0, descriptor);
        var argumentCell = registerAddress +
            argumentRegister * RecordLayout.VALUE_CELL_BYTES;
        var argumentTag = valueCellTag(0, argumentCell);
        if (argumentTag !== VALUE_TAG_INT32) {
            if (argumentTag !== VALUE_TAG_DOUBLE) return MINIMUM_INT32;
        }
        return toInt32F64(loadNumberF64(
            argumentCell + RecordLayout.VALUE_CELL_LOW, argumentTag));
    }

    function dateAddIntegerComponentKernel(heapBase, state, target,
                                           component, multiplier) {
        var componentScratch = engineScratchLeftAddress(heapBase, state);
        var multiplierScratch = engineScratchRightAddress(heapBase, state);
        store32(componentScratch, component);
        store32(multiplierScratch, multiplier);
        storeF64(target, addF64(loadF64(target), multiplyF64(
            loadI32F64(componentScratch), loadI32F64(multiplierScratch))));
        return 1;
    }

    /* Date methods read an internal numeric slot, never an inherited/public
     * property. Branding survives prototype replacement and rejects lookalikes.
     * The returned cell is transient: consume it before allocating or calling. */
    function dateReceiverValueCellKernel(heapBase, state, receiverCell, stringSupport) {
        if (valueCellTag(0, receiverCell) !== VALUE_TAG_REFERENCE) return 0;
        var receiver = valueCellReference(0, receiverCell);
        if (recordType(heapBase, receiver) !== HEAP_TYPE_OBJECT) return 0;
        if ((recordFlags(heapBase, receiver) & OBJECT_CLASS_DATE_FLAG) === 0) return 0;
        var key = valueCellReference(0, vectorCellAddress(heapBase,
            stringSupport, RuntimeSupportLayout.DATE_VALUE_KEY));
        var entry = findOwnPropertyEntryKernel(heapBase, state, receiver, key);
        if (entry === 0) return 0;
        var cell = ownPropertyEntryValueCellKernel(heapBase, receiver, entry);
        var tag = valueCellTag(0, cell);
        if (tag !== VALUE_TAG_INT32 && tag !== VALUE_TAG_DOUBLE) return 0;
        return cell;
    }

    /* Numeric internal-slot primitive. Conversion and observable method
     * ordering belong to the guest Date algorithms, never a host callback. */
    function dateTimeClipKernel(heapBase, state, targetCell, sourceCell) {
        var tag = valueCellTag(0, sourceCell);
        if (tag === VALUE_TAG_INT32) {
            copyValueCell(targetCell, sourceCell);
            return 1;
        }
        if (tag !== VALUE_TAG_DOUBLE) return 0;
        var scale = engineScratchLeftAddress(heapBase, state);
        var factor = engineScratchRightAddress(heapBase, state);
        store32(scale, DATE_MILLISECONDS_PER_DAY);
        store32(factor, DATE_MAXIMUM_DAYS);
        var invalid = 0;
        if (equalF64(loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, tag),
                     loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, tag)) === 0) invalid = 1;
        else if (greaterF64(absF64(loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, tag)),
                            multiplyF64(loadI32F64(scale), loadI32F64(factor))) === 1) invalid = 1;
        store32(factor, 0);
        if (invalid === 1) {
            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
                     divideF64(loadI32F64(factor), loadI32F64(factor)));
            setValueCellTag(0, targetCell, VALUE_TAG_DOUBLE);
        } else if (equalF64(loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, tag),
                            loadI32F64(factor)) === 1) {
            setValueCellInt32(targetCell, 0);
        } else {
            storeF64(targetCell + RecordLayout.VALUE_CELL_LOW,
                     addF64(truncateF64(loadNumberF64(sourceCell + RecordLayout.VALUE_CELL_LOW, tag)),
                            loadI32F64(factor)));
            setValueCellTag(0, targetCell, VALUE_TAG_DOUBLE);
        }
        return 1;
    }

    function dateIntrinsicKernel(heapBase, state, targetCell, registerAddress,
                                 receiverIndex, intrinsicId, stringSupport,
                                 argumentsVector, platformServices) {
        if (intrinsicId === NativeIntrinsics.NUMBER_CONSTRUCTOR) {
            if (vectorLength(heapBase, argumentsVector) === 0) {
                setValueCellInt32(targetCell, 0);
                return 1;
            }
            var descriptor = heapBase + argumentsVector + RecordLayout.VECTOR_CELLS;
            if (valueCellTag(0, descriptor) !== VALUE_TAG_INT32) return 0;
            var sourceRegister = load32(descriptor + RecordLayout.VALUE_CELL_LOW);
            var source = registerAddress +
                sourceRegister * RecordLayout.VALUE_CELL_BYTES;
            return convertValueToNumberKernel(heapBase, targetCell, source,
                platformServices, stringSupport);
        }
        if (intrinsicId === NativeIntrinsics.DATE_CONSTRUCTOR) {
            var dateArgumentCount = vectorLength(heapBase, argumentsVector);
            if (dateArgumentCount > NativeIntrinsics.DATE_COMPONENT_COUNT) {
                dateArgumentCount = NativeIntrinsics.DATE_COMPONENT_COUNT;
            }
            var dateAllocationBytes = OBJECT_RECORD_BYTES +
                RecordLayout.PROPERTY_STORAGE_SINGLE_BYTES;
            if (reserveNativeAllocationKernel(
                    heapBase, state, dateAllocationBytes) === 0) return 2;
            var dateObject = engineHeapBump(heapBase, state);
            var dateValueStorage = dateObject + OBJECT_RECORD_BYTES;
            var dateAllocationEnd = dateValueStorage + RecordLayout.PROPERTY_STORAGE_SINGLE_BYTES;
            if (dateAllocationEnd > engineHeapLimit(heapBase, state)) return 2;
            var datePrototypeCell = heapBase + stringSupport + RecordLayout.VECTOR_CELLS +
                RuntimeSupportLayout.DATE_PROTOTYPE * RecordLayout.VALUE_CELL_BYTES;
            var dateKeyCell = heapBase + stringSupport + RecordLayout.VECTOR_CELLS +
                RuntimeSupportLayout.DATE_VALUE_KEY * RecordLayout.VALUE_CELL_BYTES;
            setRecordType(heapBase, dateObject, RecordLayout.HEAP_TYPE_OBJECT);
            setRecordSize(heapBase, dateObject, OBJECT_RECORD_BYTES);
            setRecordMark(heapBase, dateObject, 0);
            setRecordFlags(heapBase, dateObject, OBJECT_CLASS_DATE_FLAG);
            setObjectPrototype(heapBase, dateObject,
                valueCellReference(0, datePrototypeCell));
            initializeOwnPropertyStorageKernel(heapBase, dateObject, dateValueStorage, 1);
            setObjectExtensible(heapBase, dateObject, 1);
            setObjectReserved(heapBase, dateObject, 0);
            initializeOwnDataEntryKernel(heapBase, dateObject, 1, dateKeyCell,
                PROPERTY_ATTRIBUTE_WRITABLE | PROPERTY_ATTRIBUTE_CONFIGURABLE, 0);
            var dateValueCell = ownPropertyEntryValueCellKernel(heapBase, dateObject, 1);
            store32(dateValueCell, VALUE_TAG_DOUBLE);
            if (dateArgumentCount === 0) {
                var dateNowPointer = platformGettimeofdayPointer(
                    heapBase, platformServices);
                if (dateNowPointer === 0) return 0;
                var dateTimeval = engineScratchLeftAddress(heapBase, state);
                if (callNativeI32(dateNowPointer, dateTimeval, 0) !== 0) {
                    return 0;
                }
                /* targetCell is unpublished conversion scratch. Do not use
                 * the adjacent engine word, which contains tv_usec. */
                store32(targetCell + RecordLayout.VALUE_CELL_LOW, 1000);
                storeF64(dateValueCell + RecordLayout.VALUE_CELL_LOW, addF64(
                    multiplyF64(loadI32F64(dateTimeval),
                        loadI32F64(targetCell + RecordLayout.VALUE_CELL_LOW)),
                    divideF64(loadI32F64(dateTimeval + 4),
                        loadI32F64(targetCell + RecordLayout.VALUE_CELL_LOW))));
            } else if (dateArgumentCount === 1) {
                var dateSingleDescriptor = vectorCellAddress(
                    heapBase, argumentsVector, 0);
                if (valueCellTag(0, dateSingleDescriptor) !==
                    VALUE_TAG_INT32) return 0;
                var dateSingleRegister = valueCellInt32(
                    0, dateSingleDescriptor);
                var dateSingleCell = registerAddress +
                    dateSingleRegister * RecordLayout.VALUE_CELL_BYTES;
                var dateSingleTag = valueCellTag(0, dateSingleCell);
                if (dateSingleTag !== VALUE_TAG_INT32) {
                    if (dateSingleTag !== VALUE_TAG_DOUBLE) return 0;
                }
                copyValueCell(dateValueCell, dateSingleCell);
            } else {
                var dateYear = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 0, 0);
                var dateMonth = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 1, 0);
                var dateDate = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 2, 1);
                var dateHours = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 3, 0);
                var dateMinutes = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 4, 0);
                var dateSeconds = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 5, 0);
                var dateMilliseconds = dateArgumentIntegerKernel(
                    heapBase, registerAddress, argumentsVector, 6, 0);
                if (dateYear === MINIMUM_INT32) return 0;
                if (dateMonth === MINIMUM_INT32) return 0;
                if (dateDate === MINIMUM_INT32) return 0;
                if (dateHours === MINIMUM_INT32) return 0;
                if (dateMinutes === MINIMUM_INT32) return 0;
                if (dateSeconds === MINIMUM_INT32) return 0;
                if (dateMilliseconds === MINIMUM_INT32) return 0;
                if (dateYear >= 0) {
                    if (dateYear <= 99) dateYear = dateYear + 1900;
                }
                if (dateMonth < -1200000) return 0;
                if (dateMonth > 1200000) return 0;
                dateYear = dateYear +
                    floorDivideDateIntegerKernel(dateMonth, 12);
                dateMonth = dateMonth % 12;
                if (dateMonth < 0) dateMonth = dateMonth + 12;
                if (dateYear < -275000) return 0;
                if (dateYear > 275000) return 0;
                var dateDay = dateDayFromYearKernel(dateYear) +
                    dateDaysBeforeMonthKernel(dateYear, dateMonth) +
                    dateDate - 1;
                store32(targetCell + RecordLayout.VALUE_CELL_HIGH, 0);
                storeF64(dateValueCell + RecordLayout.VALUE_CELL_LOW,
                         loadI32F64(targetCell + RecordLayout.VALUE_CELL_HIGH));
                var dateAddResult = dateAddIntegerComponentKernel(heapBase, state,
                    dateValueCell + RecordLayout.VALUE_CELL_LOW, dateDay, 86400000);
                dateAddResult = dateAddIntegerComponentKernel(heapBase, state,
                    dateValueCell + RecordLayout.VALUE_CELL_LOW, dateHours, 3600000);
                dateAddResult = dateAddIntegerComponentKernel(heapBase, state,
                    dateValueCell + RecordLayout.VALUE_CELL_LOW, dateMinutes, 60000);
                dateAddResult = dateAddIntegerComponentKernel(heapBase, state,
                    dateValueCell + RecordLayout.VALUE_CELL_LOW, dateSeconds, 1000);
                dateAddResult = dateAddIntegerComponentKernel(heapBase, state,
                    dateValueCell + RecordLayout.VALUE_CELL_LOW, dateMilliseconds, 1);
            }
            /* Every construction path, including the wall clock and the
             * integer-component fast path, stores a clipped millisecond. */
            if (dateTimeClipKernel(heapBase, state, dateValueCell, dateValueCell) === 0) return 0;
            setValueCellReference(targetCell, dateObject);
            setEngineHeapBump(heapBase, state, dateAllocationEnd);
            return 1;
        }
        if (receiverIndex < 0) return 0;
        var storedDateCell = dateReceiverValueCellKernel(heapBase, state,
            valueCellAddress(0, registerAddress, receiverIndex), stringSupport);
        if (storedDateCell === 0) return 0;
        if (intrinsicId === NativeIntrinsics.DATE_SET_TIME) {
            if (vectorLength(heapBase, argumentsVector) === 0) return 0;
            var timeArgument = vectorCellAddress(heapBase, argumentsVector, 0);
            if (valueCellTag(0, timeArgument) !== VALUE_TAG_INT32) return 0;
            var timeSource = valueCellAddress(0, registerAddress, valueCellInt32(0, timeArgument));
            if (dateTimeClipKernel(heapBase, state, storedDateCell, timeSource) === 0) return 0;
            copyValueCell(targetCell, storedDateCell);
            return 1;
        }
        if (intrinsicId === NativeIntrinsics.DATE_GET_TIME) {
            copyValueCell(targetCell, storedDateCell);
            return 1;
        }
        var numericTag = valueCellTag(0, storedDateCell);
        if (numericTag !== VALUE_TAG_INT32) {
            if (numericTag !== VALUE_TAG_DOUBLE) return 0;
        }
        if (equalF64(
                loadNumberF64(storedDateCell + RecordLayout.VALUE_CELL_LOW, numericTag),
                loadNumberF64(storedDateCell + RecordLayout.VALUE_CELL_LOW,
                              numericTag)) === 0) {
            copyValueCell(targetCell, storedDateCell);
            return 1;
        }
        if (intrinsicId === NativeIntrinsics.DATE_GET_TIMEZONE_OFFSET) {
            /* UTC is the existing local-time policy. Invalid Dates still
             * return NaN, not a fabricated zero-minute offset. */
            setValueCellInt32(targetCell, 0);
            return 1;
        }
        var unitCell = engineScratchLeftAddress(heapBase, state);
        store32(unitCell, 86400000);
        var wholeDays = toInt32F64(divideF64(
            loadNumberF64(storedDateCell + RecordLayout.VALUE_CELL_LOW, numericTag),
            loadI32F64(unitCell)));
        /* Keep local names distinct under Firefox 1's source decompiler.  A
         * local whose name is a prefix of another local can otherwise be
         * rewritten while Function#toString produces the kernel source. */
        var dayFloorCell = engineScratchRightAddress(heapBase, state);
        store32(dayFloorCell, wholeDays);
        if (lessF64(
                divideF64(
                    loadNumberF64(storedDateCell + RecordLayout.VALUE_CELL_LOW, numericTag),
                    loadI32F64(unitCell)),
                loadI32F64(dayFloorCell)) === 1) {
            wholeDays = wholeDays - 1;
        }
        var calendarResult = 0;
        if (intrinsicId === NativeIntrinsics.DATE_GET_DAY) {
            calendarResult = (wholeDays + 4) % 7;
            if (calendarResult < 0) calendarResult = calendarResult + 7;
        } else if (intrinsicId === NativeIntrinsics.DATE_GET_HOURS) {
            calendarResult = dateWithinDayUnitKernel(heapBase, state,
                storedDateCell, targetCell + RecordLayout.VALUE_CELL_LOW,
                wholeDays, 3600000);
            calendarResult = calendarResult % 24;
        } else if (intrinsicId === NativeIntrinsics.DATE_GET_MINUTES) {
            calendarResult = dateWithinDayUnitKernel(heapBase, state,
                storedDateCell, targetCell + RecordLayout.VALUE_CELL_LOW,
                wholeDays, 60000);
            calendarResult = calendarResult % 60;
        } else if (intrinsicId === NativeIntrinsics.DATE_GET_SECONDS) {
            calendarResult = dateWithinDayUnitKernel(heapBase, state,
                storedDateCell, targetCell + RecordLayout.VALUE_CELL_LOW,
                wholeDays, 1000);
            calendarResult = calendarResult % 60;
        } else if (intrinsicId === NativeIntrinsics.DATE_GET_MILLISECONDS) {
            calendarResult = dateWithinDayUnitKernel(heapBase, state,
                storedDateCell, targetCell + RecordLayout.VALUE_CELL_LOW,
                wholeDays, 1);
            calendarResult = calendarResult % 1000;
        } else {
            var dateYear = dateYearFromDayKernel(wholeDays);
            if (intrinsicId === NativeIntrinsics.DATE_GET_FULL_YEAR) {
                calendarResult = dateYear;
            } else {
                var dateMonth = dateMonthFromDayKernel(
                    wholeDays, dateYear);
                if (intrinsicId === NativeIntrinsics.DATE_GET_MONTH) {
                    calendarResult = dateMonth;
                } else if (intrinsicId === NativeIntrinsics.DATE_GET_DATE) {
                    calendarResult = wholeDays -
                        dateDayFromYearKernel(dateYear) -
                        dateDaysBeforeMonthKernel(dateYear, dateMonth) + 1;
                } else return 0;
            }
        }
        setValueCellInt32(targetCell, calendarResult);
        return 1;
    }

    function dateNumericValueCellKernel(heapBase, object, stringSupport) {
        if (recordType(heapBase, object) !== RecordLayout.HEAP_TYPE_OBJECT) return 0;
        var prototypeCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.DATE_PROTOTYPE);
        if (objectPrototype(heapBase, object) !==
            valueCellReference(0, prototypeCell)) return 0;
        /* ToNumber(Date) uses the ordinary number-hint valueOf-first path.
         * Bypass method invocation only while the first visible valueOf is
         * still the built-in Date numeric intrinsic.  An own override, or a
         * modified prototype, must return to the semantic engine. */
        var valueOfKeyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.VALUE_OF_KEY);
        var valueOfKey = valueCellReference(0, valueOfKeyCell);
        var currentObject = object;
        var foundValueOf = 0;
        while (currentObject !== 0) {
            var methodProperty = lastOwnPropertyEntryKernel(heapBase, currentObject);
            while (methodProperty !== 0) {
                if (stringKeysEqualKernel(
                        heapBase,
                        ownPropertyEntryKeyKernel(heapBase, currentObject, methodProperty),
                        valueOfKey) === 1) {
                    var methodCell = ownPropertyEntryValueCellKernel(heapBase, currentObject, methodProperty);
                    if (valueCellTag(0, methodCell) !==
                            RecordLayout.VALUE_TAG_REFERENCE) return 0;
                    var methodFunction = valueCellReference(0, methodCell);
                    if (recordType(heapBase, methodFunction) !==
                            RecordLayout.HEAP_TYPE_NATIVE_FUNCTION) return 0;
                    if (nativeFunctionMetadata(heapBase, methodFunction) !==
                            NativeIntrinsics.DATE_GET_TIME) return 0;
                    foundValueOf = 1;
                    methodProperty = 0;
                    currentObject = 0;
                } else {
                    methodProperty = previousOwnPropertyEntryKernel(heapBase, currentObject, methodProperty);
                }
            }
            if (currentObject !== 0) {
                currentObject = objectPrototype(
                    heapBase, currentObject);
            }
        }
        if (foundValueOf === 0) return 0;
        var keyCell = vectorCellAddress(
            heapBase, stringSupport, RuntimeSupportLayout.DATE_VALUE_KEY);
        var key = valueCellReference(0, keyCell);
        var property = lastOwnPropertyEntryKernel(heapBase, object);
        while (property !== 0) {
            if (ownPropertyEntryKeyKernel(heapBase, object, property) === key) {
                var valueCell = ownPropertyEntryValueCellKernel(heapBase, object, property);
                var tag = valueCellTag(0, valueCell);
                if (tag === VALUE_TAG_INT32) return valueCell;
                if (tag === VALUE_TAG_DOUBLE) return valueCell;
                return 0;
            }
            property = previousOwnPropertyEntryKernel(heapBase, object, property);
        }
        return 0;
    }

    var api = {constants: constants, functions: {
        floorDivideDateIntegerKernel: floorDivideDateIntegerKernel,
        dateLeapYearKernel: dateLeapYearKernel,
        dateDayFromYearKernel: dateDayFromYearKernel,
        dateDaysBeforeMonthKernel: dateDaysBeforeMonthKernel,
        dateYearFromDayKernel: dateYearFromDayKernel,
        dateMonthFromDayKernel: dateMonthFromDayKernel,
        dateWithinDayUnitKernel: dateWithinDayUnitKernel,
        dateArgumentIntegerKernel: dateArgumentIntegerKernel,
        dateAddIntegerComponentKernel: dateAddIntegerComponentKernel,
        dateReceiverValueCellKernel: dateReceiverValueCellKernel,
        dateTimeClipKernel: dateTimeClipKernel,
        dateIntrinsicKernel: dateIntrinsicKernel,
        dateNumericValueCellKernel: dateNumericValueCellKernel
    }};
    root.GuestVMDateKernel = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
}(this));
