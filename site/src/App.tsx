import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { Accuracy } from "./pages/Accuracy";
import { Calls } from "./pages/Calls";
import { HomeCourt } from "./pages/HomeCourt";
import { Method } from "./pages/Method";
import { Misses } from "./pages/Misses";
import { Refs } from "./pages/Refs";
import { Teams } from "./pages/Teams";
import { Home } from "./home/Home";
import { Library } from "./pages/Library";
import { ChannelChange } from "./components/ChannelChange";

// HashRouter so deep links work on a static host without server rewrites.
export default function App() {
  return (
    <HashRouter>
      <ChannelChange>
      <Routes>
        <Route index element={<Home />} />
        <Route element={<Shell />}>
          <Route path="accuracy" element={<Accuracy />} />
          <Route path="calls" element={<Calls />} />
          <Route path="home-court" element={<HomeCourt />} />
          <Route path="refs" element={<Refs />} />
          <Route path="teams" element={<Teams />} />
          <Route path="misses" element={<Misses />} />
          <Route path="library" element={<Library />} />
          <Route path="method" element={<Method />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </ChannelChange>
    </HashRouter>
  );
}
