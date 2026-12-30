/* ES5.1 Date algorithms executed by the guest interpreter. Calendar arithmetic
 * is shared with date.js, not delegated to the embedding VM's Date. Local time
 * retains the existing UTC policy; timezone/DST discovery is a separate task. */
(function () {
    var support = GuestVMDateSupport, primitive = __guestDatePrimitives;
    var getTime = primitive.getTime, setTime = primitive.setTime;
    var numericDate = primitive.construct, now = Date.now;
    var call = __guestObjectPrimitives.call;
    var toPrimitive = __guestObjectPrimitives.primitive;
    var objectTag = Object.prototype.toString, object = Object, number = Number;
    var typeError = TypeError, rangeError = RangeError;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var floor = Math.floor, abs = Math.abs;
    function integer(value) { return value < 0 ? -floor(-value) : floor(value); }
    function pad(value, width) {
        var text = "" + abs(value);
        while (text.length < width) text = "0" + text;
        return text;
    }
    function utcString(value) {
        if (value !== value) return "Invalid Date";
        var year = support.field(value, "FullYear");
        return weekdays[support.field(value, "Day")] + ", " +
            pad(support.field(value, "Date"), 2) + " " + months[support.field(value, "Month")] +
            " " + (year < 0 ? "-" : "") + pad(year, 4) + " " +
            pad(support.field(value, "Hours"), 2) + ":" + pad(support.field(value, "Minutes"), 2) +
            ":" + pad(support.field(value, "Seconds"), 2) + " GMT";
    }
    function dateString(value) {
        if (value !== value) return "Invalid Date";
        var year = support.field(value, "FullYear");
        return weekdays[support.field(value, "Day")] + " " + months[support.field(value, "Month")] +
            " " + pad(support.field(value, "Date"), 2) + " " + (year < 0 ? "-" : "") + pad(year, 4);
    }
    function timeString(value) {
        if (value !== value) return "Invalid Date";
        return pad(support.field(value, "Hours"), 2) + ":" + pad(support.field(value, "Minutes"), 2) +
            ":" + pad(support.field(value, "Seconds"), 2) + " GMT+0000 (UTC)";
    }
    this.__guestDateConstructor = function (year, month, date, hours, minutes, seconds, milliseconds) {
        "use strict";
        if (!this) { var time = now(); return dateString(time) + " " + timeString(time); }
        if (!arguments.length) return new numericDate();
        if (arguments.length === 1) {
            var value = toPrimitive(year, call(objectTag, year) === "[object Date]");
            return new numericDate(typeof value === "string" ? support.parse(value) : number(value));
        }
        var values = [], count = arguments.length < 7 ? arguments.length : 7;
        for (var index = 0; index < count; index++) values[index] = number(arguments[index]);
        return new numericDate(support.construct(values, 0));
    };
    this.__guestDateUTC = function (year, month, date, hours, minutes, seconds, milliseconds) {
        year = number(year); month = number(month);
        date = arguments.length > 2 ? number(date) : 1;
        hours = arguments.length > 3 ? number(hours) : 0;
        minutes = arguments.length > 4 ? number(minutes) : 0;
        seconds = arguments.length > 5 ? number(seconds) : 0;
        milliseconds = arguments.length > 6 ? number(milliseconds) : 0;
        var y = integer(year);
        if (y === y && y >= 0 && y <= 99) year = y + 1900;
        return support.timeClip(support.makeTime(year, month, date, hours, minutes, seconds, milliseconds));
    };
    this.__guestDateParse = function (value) { return support.parse("" + toPrimitive(value, true)); };
    this.__guestDateSetTime = function (value) {
        "use strict";
        call(getTime, this);
        return call(setTime, this, number(value));
    };
    function setter(field, count) {
        return function (value) {
            "use strict";
            var previous = call(getTime, this), values = [];
            var length = arguments.length < count ? arguments.length : count;
            for (var index = 0; index < length; index++) values[index] = number(arguments[index]);
            return call(setTime, this, support.setField(previous, field, values));
        };
    }
    var fields = ["Milliseconds", "Seconds", "Minutes", "Hours", "Date", "Month", "FullYear"];
    var counts = [1, 2, 3, 4, 1, 2, 3];
    for (var i = 0; i < fields.length; i++) this["__guestDateSet" + fields[i]] = setter(fields[i], counts[i]);
    this.__guestDateGetYear = function () { "use strict"; return support.field(call(getTime, this), "FullYear") - 1900; };
    this.__guestDateSetYear = function (value) {
        "use strict";
        var previous = call(getTime, this), year = number(value);
        if (year === year) { year = integer(year); if (year >= 0 && year <= 99) year += 1900; }
        return call(setTime, this, support.setField(previous, "FullYear", [year]));
    };
    this.__guestDateISOString = function () {
        "use strict";
        var value = call(getTime, this);
        if (value !== value) throw new rangeError("Invalid time value");
        return support.toString(value);
    };
    this.__guestDateUTCString = function () { "use strict"; return utcString(call(getTime, this)); };
    this.__guestDateString = function () {
        "use strict";
        var value = call(getTime, this);
        return value !== value ? "Invalid Date" : dateString(value) + " " + timeString(value);
    };
    this.__guestDateDateString = function () { "use strict"; return dateString(call(getTime, this)); };
    this.__guestDateTimeString = function () { "use strict"; return timeString(call(getTime, this)); };
    this.__guestDateJSON = function (key) {
        "use strict";
        if (this === null || this === undefined) throw new typeError("Date.toJSON requires an object");
        var receiver = object(this), value = toPrimitive(receiver, false);
        if (typeof value === "number" && (value !== value || value === Infinity || value === -Infinity)) return null;
        var method = receiver.toISOString;
        if (typeof method !== "function") throw new typeError("toISOString is not callable");
        return call(method, receiver);
    };
}());
