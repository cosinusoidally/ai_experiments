/* Optional SDL input driver using ordinary JS-shell ctypes, no callbacks.
 * Run under the Windows guest executable or a ctypes-capable Windows shell:
 *   js.exe windows_send_keys.js right up z r i
 *   js.exe windows_send_keys.js --close
 * Only one SDL_app window may be open. Wine ignores XSendEvent keyboard
 * injection; Windows virtual keys need their mapped scan codes instead.
 */
(function (args) {
    var user = ctypes.open("user32.dll"), kernel = ctypes.open("kernel32.dll");
    var abi = ctypes.winapi_abi || ctypes.default_abi;
    var u32 = ctypes.uint32_t, string = ctypes.char.ptr;
    var find = user.declare("FindWindowA", abi, u32, string, string);
    var foreground = user.declare("SetForegroundWindow", abi, u32, u32);
    var scanCode = user.declare("MapVirtualKeyA", abi, u32, u32, u32);
    var keyEvent = user.declare("keybd_event", abi, ctypes.void_t, u32, u32, u32, u32);
    var post = user.declare("PostMessageA", abi, u32, u32, u32, u32, u32);
    var sleep = kernel.declare("Sleep", abi, ctypes.void_t, u32);
    var WM_CLOSE = 0x10, KEYUP = 2, EXTENDED = 1;
    var named = {left: 37, up: 38, right: 39, down: 40, space: 32};
    var window = find("SDL_app", null);
    if (!window) throw new Error("no SDL_app window; start the demo first");
    if (!args.length) throw new Error("expected keys or --close");
    if (args[0] === "--close") {
        if (args.length !== 1) throw new Error("--close takes no keys");
        if (!post(window, WM_CLOSE, 0, 0)) throw new Error("PostMessageA failed");
        print("sent normal WM_CLOSE to SDL window " + window);
    } else {
        foreground(window); sleep(300);
        for (var i = 0; i < args.length; i++) {
            var name = args[i], key = named[name];
            if (!key && /^[a-z]$/.test(name)) key = name.toUpperCase().charCodeAt(0);
            if (!key) throw new Error("unsupported key: " + name);
            var scan = scanCode(key, 0);
            var flags = key >= named.left && key <= named.down ? EXTENDED : 0;
            keyEvent(key, scan, flags, 0); sleep(100);
            keyEvent(key, scan, flags | KEYUP, 0); sleep(400);
            print("sent key down/up: " + name);
        }
    }
    user.close(); kernel.close();
}(typeof scriptArgs !== "undefined" ? scriptArgs : arguments));
