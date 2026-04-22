import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { detectAppRuntime } from "./lib/runtime";
import "./index.css";
import NoirGuardianProvider from "./components/provider/provider";

const printConsoleSecurityWarning = () => {
  const asciiArt = String.raw`
 _   _  ___  _   _ ____    ____ _   _  _    ____  _____ 
| \ | |/ _ \| | | |  _ \  / ___| | | || |  / ___|| ____|
|  \| | | | | | | | |_) | | |   | |_| || |  \___ \|  _|  
| |\  | |_| | |_| |  _ <  | |___|  _  || |___ ___) | |___ 
|_| \_|\___/ \___/|_| \_\  \____|_| |_||_____|____/|_____|
`;

  console.log(
    `%c${asciiArt}\n%cSTOP.\n%cDO NOT PASTE COMMANDS, TOKENS, JAVASCRIPT, OR "FIXES" INTO THIS CONSOLE.\nAnyone telling you to do that may be trying to steal your vault, install malware, or take over your accounts.\nIf someone asked you to open DevTools and paste something here, close the console right now.`,
    "color: #ff4d4f; font-weight: 900;",
    "color: #ff4d4f; font-size: 32px; font-weight: 900;",
    "color: #ffd3d4; background: #24090a; font-size: 16px; font-weight: 800; padding: 8px 12px;",
  );
};

printConsoleSecurityWarning();

const runtime = detectAppRuntime();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <NoirGuardianProvider>
      <App />
    </NoirGuardianProvider>
  </React.StrictMode>,
);

if ("serviceWorker" in navigator && !runtime.isNativeShell) {
  navigator.serviceWorker
    .register("/service-worker.js", { scope: "/" })
    .then((registration) =>
      console.log("Service worker registered:", registration),
    )
    .catch((error) =>
      console.warn("Service worker registration failed:", error),
    );
}
