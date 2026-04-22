import { useContext } from "react";
import { NoirAuthContext } from "./context";

export default function useNoirContext() {
  const context = useContext(NoirAuthContext);
  if (!context) {
    throw Error("You must use this hook inside a noir provider")
  }
  return context;
}
