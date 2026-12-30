import {trackChannel} from "./channels";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

trackChannel();window.addEventListener("gc-analytics",trackChannel);
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import "./platform.css";
import "./edition.css";
import "./tabs.css";

import "./workspace.css";
import "./front.css";

import "./experience.css";

import "./identity.css";

import "./glass.css";

import "./finishes.css";
import "./outro.css";
