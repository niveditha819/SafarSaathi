import { Route, Routes } from "react-router-dom";

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <main className="min-h-screen flex items-center justify-center p-6">
            <h1 className="text-2xl font-bold text-brand-700">SafarSaathi — scaffold OK</h1>
          </main>
        }
      />
    </Routes>
  );
}
