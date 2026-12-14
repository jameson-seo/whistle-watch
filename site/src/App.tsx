import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { Accuracy } from "./pages/Accuracy";
import { Calls } from "./pages/Calls";
import { HomeCourt } from "./pages/HomeCourt";
import { Landing } from "./pages/Landing";
import { Method } from "./pages/Method";
import { Misses } from "./pages/Misses";
import { Refs } from "./pages/Refs";
import { Stars } from "./pages/Stars";
import { Teams } from "./pages/Teams";

// HashRouter so deep links work on GitHub Pages without server rewrites.
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Landing />} />
          <Route path="accuracy" element={<Accuracy />} />
          <Route path="calls" element={<Calls />} />
          <Route path="home-court" element={<HomeCourt />} />
          <Route path="stars" element={<Stars />} />
          <Route path="refs" element={<Refs />} />
          <Route path="teams" element={<Teams />} />
          <Route path="misses" element={<Misses />} />
          <Route path="method" element={<Method />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
