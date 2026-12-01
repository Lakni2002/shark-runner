
import { EventBus } from "./EventBus";

const KEY = "shark-runner-sound";

export function isSoundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundOn(on) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    
  }
  EventBus.emit("sound-changed", on); 
}
