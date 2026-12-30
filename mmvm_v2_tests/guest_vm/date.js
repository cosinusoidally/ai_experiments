/* Deterministic ES5.1 Date arithmetic. The guest currently defines its local
 * time zone as UTC; calendar conversion never delegates to the host VM's Date. */
(function (root) {
    /* Capture implementation primitives before application mutation. This
     * module also executes as guest bytecode in the private library context. */
    var floor = Math.floor, absolute = Math.abs;
    var numberValue = Number, stringValue = String;
    var charAtMethod = String.prototype.charAt;
    var charCodeAtMethod = String.prototype.charCodeAt;
    var objectPrimitives = root.__guestObjectPrimitives;
    var call = objectPrimitives ? objectPrimitives.call : function (method, receiver, index) {
        return method.call(receiver, index);
    };

    function characterAt(source, index) { return call(charAtMethod, source, index); }
    function characterCodeAt(source, index) { return call(charCodeAtMethod, source, index); }
    var MS_SECOND = 1000;
    var MS_MINUTE = 60000;
    var MS_HOUR = 3600000;
    var MS_DAY = 86400000;

    function integer(value) {
        value = numberValue(value);
        if (value !== value || value === 0 ||
            value === Infinity || value === -Infinity) return value;
        return value < 0 ? -floor(-value) : floor(value);
    }

    function modulo(value, divisor) {
        var result = value % divisor;
        return result < 0 ? result + divisor : result;
    }

    function leapYear(year) {
        return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }

    function dayFromYear(year) {
        return 365 * (year - 1970) + floor((year - 1969) / 4) -
            floor((year - 1901) / 100) +
            floor((year - 1601) / 400);
    }

    function daysBeforeMonth(year, month) {
        var starts = leapYear(year) ?
            [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335] :
            [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
        return starts[month];
    }

    function makeTime(year, month, date, hours, minutes, seconds, milliseconds) {
        year = integer(year);
        month = integer(month);
        date = integer(date);
        hours = integer(hours);
        minutes = integer(minutes);
        seconds = integer(seconds);
        milliseconds = integer(milliseconds);
        if (year !== year || month !== month || date !== date || hours !== hours ||
            minutes !== minutes || seconds !== seconds ||
            milliseconds !== milliseconds) return NaN;
        year += floor(month / 12);
        month = modulo(month, 12);
        return (dayFromYear(year) + daysBeforeMonth(year, month) + date - 1) *
            MS_DAY + hours * MS_HOUR + minutes * MS_MINUTE +
            seconds * MS_SECOND + milliseconds;
    }

    function timeClip(value) {
        value = numberValue(value);
        if (value !== value || value === Infinity || value === -Infinity ||
            absolute(value) > 8640000000000000) return NaN;
        return integer(value) + 0;
    }

    function construct(argumentsList, now) {
        if (!argumentsList.length) return timeClip(now);
        if (argumentsList.length === 1) return timeClip(argumentsList[0]);
        var year = integer(argumentsList[0]);
        if (year === year && year >= 0 && year <= 99) year += 1900;
        return timeClip(makeTime(
            year, argumentsList[1],
            argumentsList.length > 2 ? argumentsList[2] : 1,
            argumentsList.length > 3 ? argumentsList[3] : 0,
            argumentsList.length > 4 ? argumentsList[4] : 0,
            argumentsList.length > 5 ? argumentsList[5] : 0,
            argumentsList.length > 6 ? argumentsList[6] : 0));
    }

    function yearFromTime(value) {
        if (value !== value) return NaN;
        var year = 1970 + floor(value / (365.2425 * MS_DAY));
        while (value < dayFromYear(year) * MS_DAY) year--;
        while (value >= dayFromYear(year + 1) * MS_DAY) year++;
        return year;
    }

    function monthFromTime(value) {
        var year = yearFromTime(value);
        if (year !== year) return NaN;
        var day = floor(value / MS_DAY) - dayFromYear(year);
        var month = 11;
        while (month > 0 && day < daysBeforeMonth(year, month)) month--;
        return month;
    }

    function dateFromTime(value) {
        var year = yearFromTime(value);
        if (year !== year) return NaN;
        var month = monthFromTime(value);
        return floor(value / MS_DAY) - dayFromYear(year) -
            daysBeforeMonth(year, month) + 1;
    }

    function field(value, name) {
        value = numberValue(value);
        if (value !== value) return NaN;
        if (name === "FullYear") return yearFromTime(value);
        if (name === "Month") return monthFromTime(value);
        if (name === "Date") return dateFromTime(value);
        if (name === "Day") return modulo(floor(value / MS_DAY) + 4, 7);
        if (name === "Hours") return modulo(floor(value / MS_HOUR), 24);
        if (name === "Minutes") return modulo(floor(value / MS_MINUTE), 60);
        if (name === "Seconds") return modulo(floor(value / MS_SECOND), 60);
        if (name === "Milliseconds") return modulo(floor(value), 1000);
        throw new Error("unknown guest Date field " + name);
    }

    function setField(value, name, args) {
        if (name === "Time") return timeClip(args.length ? args[0] : NaN);
        value = numberValue(value);
        if (value !== value) {
            if (name !== "FullYear") return NaN;
            value = 0;
        }
        var year = yearFromTime(value);
        var month = monthFromTime(value);
        var date = dateFromTime(value);
        var hours = field(value, "Hours");
        var minutes = field(value, "Minutes");
        var seconds = field(value, "Seconds");
        var milliseconds = field(value, "Milliseconds");
        if (name === "Milliseconds") milliseconds = args[0];
        else if (name === "Seconds") {
            seconds = args[0];
            if (args.length > 1) milliseconds = args[1];
        } else if (name === "Minutes") {
            minutes = args[0];
            if (args.length > 1) seconds = args[1];
            if (args.length > 2) milliseconds = args[2];
        } else if (name === "Hours") {
            hours = args[0];
            if (args.length > 1) minutes = args[1];
            if (args.length > 2) seconds = args[2];
            if (args.length > 3) milliseconds = args[3];
        } else if (name === "Date") date = args[0];
        else if (name === "Month") {
            month = args[0];
            if (args.length > 1) date = args[1];
        } else if (name === "FullYear") {
            year = args[0];
            if (args.length > 1) month = args[1];
            if (args.length > 2) date = args[2];
        }
        return timeClip(makeTime(year, month, date, hours, minutes, seconds,
                                 milliseconds));
    }

    function pad(value, width) {
        var result = stringValue(absolute(value));
        while (result.length < width) result = "0" + result;
        return result;
    }

    function toString(value) {
        value = numberValue(value);
        if (value !== value) return "Invalid Date";
        var year = yearFromTime(value);
        var yearText = year >= 0 && year <= 9999 ? pad(year, 4) :
            (year < 0 ? "-" : "+") + pad(year, 6);
        return yearText + "-" + pad(monthFromTime(value) + 1, 2) +
            "-" + pad(dateFromTime(value), 2) + "T" +
            pad(field(value, "Hours"), 2) + ":" +
            pad(field(value, "Minutes"), 2) + ":" +
            pad(field(value, "Seconds"), 2) + "." +
            pad(field(value, "Milliseconds"), 3) + "Z";
    }

    function decimalDigit(code) {
        return code >= 48 && code <= 57 ? code - 48 : -1;
    }

    function decimalAt(source, start, count) {
        var value = 0;
        var index = 0;
        while (index < count) {
            var digit = decimalDigit(characterCodeAt(source, start + index));
            if (start + index >= source.length || digit < 0) return -1;
            value = value * 10 + digit;
            index++;
        }
        return value;
    }

    /* Round-trip the two human-readable formats emitted by date_runtime.js.
     * This is deliberately not a host-dependent, permissive date parser. */
    function parseOwnString(source) {
        var parts = [], word = "", index;
        for (index = 0; index <= source.length; index++) {
            var character = characterAt(source, index);
            if (character === " " || index === source.length) {
                if (word !== "") { parts[parts.length] = word; word = ""; }
            } else word += character;
        }
        var utc = parts.length === 6 && parts[5] === "GMT";
        var dateOnly = parts.length === 4;
        if (!dateOnly && !utc && !(parts.length === 7 && parts[5] === "GMT+0000" &&
            parts[6] === "(UTC)")) return NaN;
        var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        var monthText = parts[utc ? 2 : 1], month = -1;
        for (index = 0; index < months.length; index++) {
            if (monthText === months[index]) month = index;
        }
        var dayText = parts[utc ? 1 : 2], yearText = parts[3];
        var yearStart = characterAt(yearText, 0) === "-" ? 1 : 0;
        var year = decimalAt(yearText, yearStart, yearText.length - yearStart);
        var day = decimalAt(dayText, 0, dayText.length);
        var clock = dateOnly ? "00:00:00" : parts[4];
        if (month < 0 || day < 1 || day > 31 || year < 0 ||
            clock.length !== 8 || characterAt(clock, 2) !== ":" || characterAt(clock, 5) !== ":") return NaN;
        if (yearStart) year = -year;
        var hour = decimalAt(clock, 0, 2), minute = decimalAt(clock, 3, 2);
        var second = decimalAt(clock, 6, 2);
        if (hour < 0 || hour > 23 || minute < 0 || minute > 59 ||
            second < 0 || second > 59) return NaN;
        return timeClip(makeTime(year, month, day, hour, minute, second, 0));
    }

    /* ES5.1 only requires implementations to accept their own Date string
     * formats plus the standardized date-time form. The guest's canonical
     * local zone is UTC, so absent offsets are deterministic as well. */
    function parse(source) {
        source = stringValue(source);
        var length = source.length;
        if (length < 4) return NaN;
        if (decimalDigit(characterCodeAt(source, 0)) < 0 &&
            characterAt(source, 0) !== "+" && characterAt(source, 0) !== "-") return parseOwnString(source);
        var position = 0;
        var yearDigits = 4;
        var yearSign = 1;
        if (characterAt(source, 0) === "+" || characterAt(source, 0) === "-") {
            yearSign = characterAt(source, 0) === "-" ? -1 : 1;
            position = 1;
            yearDigits = 6;
        }
        var year = decimalAt(source, position, yearDigits);
        if (year < 0) return NaN;
        if (year === 0 && yearSign < 0) return NaN;
        year *= yearSign;
        position += yearDigits;
        var month = 1;
        var date = 1;
        if (characterAt(source, position) === "-") {
            month = decimalAt(source, position + 1, 2);
            if (month < 1 || month > 12) return NaN;
            position += 3;
            if (characterAt(source, position) === "-") {
                date = decimalAt(source, position + 1, 2);
                if (date < 1 || date > 31) return NaN;
                position += 3;
            }
        }
        var nextMonthDay = daysBeforeMonth(year, month);
        if (month === 12) nextMonthDay = leapYear(year) ? 366 : 365;
        if (date > nextMonthDay - daysBeforeMonth(year, month - 1)) return NaN;
        if (position === length) {
            return timeClip(makeTime(year, month - 1, date, 0, 0, 0, 0));
        }
        if (characterAt(source, position) !== "T" ||
            characterAt(source, position + 3) !== ":") return NaN;
        var hours = decimalAt(source, position + 1, 2);
        var minutes = decimalAt(source, position + 4, 2);
        if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return NaN;
        position += 6;
        var seconds = 0;
        var milliseconds = 0;
        if (characterAt(source, position) === ":") {
            seconds = decimalAt(source, position + 1, 2);
            if (seconds < 0 || seconds > 59) return NaN;
            position += 3;
            if (characterAt(source, position) === ".") {
                if (position + 4 > length) return NaN;
                milliseconds = decimalAt(source, position + 1, 3);
                if (milliseconds < 0) return NaN;
                position += 4;
            }
        }
        var offsetMinutes = 0;
        if (characterAt(source, position) === "Z") position++;
        else if (characterAt(source, position) === "+" ||
                 characterAt(source, position) === "-") {
            var sign = characterAt(source, position++) === "+" ? 1 : -1;
            var offsetHours = decimalAt(source, position, 2);
            position += 2;
            /* Widely used compact numeric offsets are accepted as a
             * deliberate extension to ES5.1's colon-separated offset. */
            if (characterAt(source, position) === ":") position++;
            var offsetPartMinutes = decimalAt(source, position, 2);
            if (offsetHours < 0 || offsetHours > 23 ||
                offsetPartMinutes < 0 || offsetPartMinutes > 59) return NaN;
            offsetMinutes = sign * (offsetHours * 60 + offsetPartMinutes);
            position += 2;
        }
        if (position !== length || (hours === 24 &&
            (minutes || seconds || milliseconds))) return NaN;
        return timeClip(makeTime(year, month - 1, date, hours, minutes,
            seconds, milliseconds) - offsetMinutes * MS_MINUTE);
    }

    var DateSupport = {
        construct: construct,
        field: field,
        makeTime: makeTime,
        timeClip: timeClip,
        dayFromYear: dayFromYear,
        leapYear: leapYear,
        parse: parse,
        setField: setField,
        toString: toString,
        localTimezoneOffset: function () { return 0; }
    };
    root.GuestVMDateSupport = DateSupport;
    if (typeof module !== "undefined" && module.exports) {
        module.exports = DateSupport;
    }
}(this));
