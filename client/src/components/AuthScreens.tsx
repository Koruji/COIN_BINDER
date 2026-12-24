import { useState } from "react";

import { LoginScreen } from "@/components/LoginScreen";
import { SignUpScreen } from "@/components/SignUpScreen";

export function AuthScreens() {
  const [signingUp, setSigningUp] = useState(false);

  return signingUp ? (
    <SignUpScreen onLogIn={() => setSigningUp(false)} />
  ) : (
    <LoginScreen onSignUp={() => setSigningUp(true)} />
  );
}
