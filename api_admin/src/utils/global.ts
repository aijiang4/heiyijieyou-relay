import { MessagePlugin } from "tdesign-vue-next";

declare global {
  interface Window {
    $message: typeof MessagePlugin;
    $port: string;
  }
}

window.$message = MessagePlugin;

// Fix: Force passive event listeners for scroll-blocking events to suppress browser violations
// caused by third-party UI components (e.g., TDesign) not marking wheel/touch listeners as passive.
const originalAddEventListener = EventTarget.prototype.addEventListener;
EventTarget.prototype.addEventListener = function (
  type: string,
  listener: EventListenerOrEventListenerObject,
  options?: boolean | AddEventListenerOptions
) {
  const passiveEvents = ["wheel", "mousewheel", "touchstart", "touchmove"];
  if (passiveEvents.includes(type)) {
    if (typeof options === "boolean") {
      options = { capture: options, passive: true };
    } else if (options == null) {
      options = { passive: true };
    } else if (!options.passive) {
      options = { ...options, passive: true };
    }
  }
  return originalAddEventListener.call(this, type, listener, options);
};
