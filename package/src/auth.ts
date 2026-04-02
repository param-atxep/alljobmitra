import NextAuth from "next-auth";
import { config } from "./auth.config";

let handlers: any = null;
let auth: any = null;
let signIn: any = null;
let signOut: any = null;

try {
  const authResult = NextAuth(config);
  handlers = authResult.handlers;
  auth = authResult.auth;
  signIn = authResult.signIn;
  signOut = authResult.signOut;

  if (!handlers) {
    console.error("NextAuth initialization failed: handlers is undefined");
  }
} catch (error) {
  console.error("Failed to initialize NextAuth:", error);
}

export { handlers, auth, signIn, signOut };
