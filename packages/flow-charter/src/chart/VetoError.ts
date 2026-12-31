import type { VetoAction } from "./types";

/** A change a `before*` callback has refused or not answered in time; an error of the callback is in `cause`. */
export class VetoError extends Error {
  readonly action: VetoAction;
  readonly id: string;

  constructor(action: VetoAction, id: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "VetoError";
    this.action = action;
    this.id = id;
  }
}
