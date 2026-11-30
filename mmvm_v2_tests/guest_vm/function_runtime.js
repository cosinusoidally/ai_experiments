/* ES5.1 Function.apply's observable CreateList operation. Dense primitive
 * forwarding stays in the kernel; getters/conversions run in guest frames. */
(function () {
    var call = __guestObjectPrimitives.call;
    var apply = __guestFunctionApplyPrimitive;
    var define = Object.defineProperty, create = Object.create;
    var typeError = TypeError;
    this.__guestFunctionApply = function (thisArgument, argumentList) {
        "use strict";
        if (typeof this !== "function") throw new typeError("Function.apply receiver is not callable");
        if (argumentList === null || argumentList === undefined) {
            return call(apply, this, thisArgument);
        }
        var kind = typeof argumentList;
        if (kind !== "object" && kind !== "function") {
            throw new typeError("Function.apply arguments must be an object");
        }
        var length = argumentList.length >>> 0;
        var values = [], descriptor = create(null);
        descriptor.writable = true;
        descriptor.enumerable = true;
        descriptor.configurable = true;
        /* Internal list creation must not invoke inherited array setters.
         * One private descriptor is reused, rather than one object per item. */
        for (var index = 0; index < length; index++) {
            descriptor.value = argumentList[index];
            define(values, index, descriptor);
        }
        return call(apply, this, thisArgument, values);
    };
}());
