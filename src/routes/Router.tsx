import {Route, createRoutesFromElements } from "react-router-dom";
import React from "react";

import Home from './Home/Home'
import Reader from "./Reader/Reader";
import Settings from "./Settings/Settings";
import Info from "./Info/Info";
import Statistics from "./Statistics/Statistics";

export default (
  createRoutesFromElements(
    <>
      <Route path="/" element={<Home />} />
      <Route path="/settings/*" element={<Settings />} />
      <Route path="/reader" element={<Reader />} />
      <Route path="/info/:bookHash" element={<Info />} />
      <Route path="/statistics" element={<Statistics />} />
      <Route path="/reader/:bookHash1/" element={<Reader />}/>
      <Route path="/reader/:bookHash1/:bookHash2/" element={<Reader />}/>
    </>
  )
);