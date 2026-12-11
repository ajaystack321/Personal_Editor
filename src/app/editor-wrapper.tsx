"use client";

import dynamic from "next/dynamic";

const EditorClient = dynamic(
  () => import("./editor-client"),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen grid place-items-center">
        Loading Personal Editor...
      </div>
    ),
  }
);

export default function EditorWrapper() {
  return <EditorClient />;
}
