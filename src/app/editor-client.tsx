"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";

type Doc = {
  id: string;
  title: string;
  content: string;
  created_at: string;
};

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [selected, setSelected] = useState<Doc | null>(null);
  const [title, setTitle] = useState("Untitled Document");
  const [message, setMessage] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: "",
    editorProps: {
      attributes: {
        class: "document-content outline-none min-h-[650px] p-12",
      },
    },
  });

  async function loadDocs() {
    if (!supabase || !user) return;
    const { data, error } = await supabase
      .from("documents")
      .select("id,title,content,created_at")
      .order("created_at", { ascending: false });

    if (error) setMessage(error.message);
    else setDocs(data || []);
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user || null);
        setSelected(null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) loadDocs();
    else setDocs([]);
  }, [user]);

  useEffect(() => {
    if (selected && editor) {
      setTitle(selected.title);
      editor.commands.setContent(selected.content || "");
    }
  }, [selected, editor]);

  async function authenticate(signUp: boolean) {
    if (!supabase) return setMessage("Supabase configuration missing.");
    const result = signUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    setMessage(result.error?.message || (signUp
      ? "Check your email if confirmation is required."
      : "Login successful."));
    if (result.data.user) setUser(result.data.user);
  }

  async function saveDocument() {
    if (!supabase || !user || !editor) return;

    const payload = {
      title,
      content: editor.getHTML(),
    };

    const result = selected
      ? await supabase.from("documents")
          .update(payload).eq("id", selected.id).select().single()
      : await supabase.from("documents")
          .insert({ ...payload, user_id: user.id })
          .select().single();

    if (result.error) return setMessage(result.error.message);

    setSelected(result.data as Doc);
    await loadDocs();
    setMessage("Document saved successfully.");
  }

  function newDocument() {
    setSelected(null);
    setTitle("Untitled Document");
    editor?.commands.clearContent();
  }

  async function deleteDocument() {
    if (!supabase || !selected) return;
    if (!window.confirm("Delete this document?")) return;

    const { error } = await supabase
      .from("documents")
      .delete()
      .eq("id", selected.id);

    if (error) return setMessage(error.message);
    setSelected(null);
    setTitle("Untitled Document");
    editor?.commands.clearContent();
    await loadDocs();
    setMessage("Document deleted.");
  }

  if (!supabase) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-100 p-6">
        <div className="bg-white rounded-2xl p-8 shadow max-w-lg w-full">
          <h1 className="text-2xl font-bold">Supabase Setup</h1>
          <p className="mt-3 text-slate-600">
            Add your Supabase URL and anon key to .env.local,
            then restart the development server.
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-100 p-5">
        <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md">
          <h1 className="text-3xl font-bold">Personal Editor</h1>
          <p className="text-slate-500 mt-2 mb-6">
            Your personal document workspace
          </p>
          <input className="w-full border p-3 rounded-lg mb-3"
            placeholder="Email" type="email" value={email}
            onChange={e => setEmail(e.target.value)} />
          <input className="w-full border p-3 rounded-lg mb-4"
            placeholder="Password" type="password" value={password}
            onChange={e => setPassword(e.target.value)} />
          <div className="flex gap-3">
            <button onClick={() => authenticate(false)}
              className="flex-1 bg-blue-600 text-white p-3 rounded-lg">
              Login
            </button>
            <button onClick={() => authenticate(true)}
              className="flex-1 border p-3 rounded-lg">
              Sign Up
            </button>
          </div>
          <p className="text-sm mt-4 text-slate-500">{message}</p>
        </div>
      </main>
    );
  }

  const tool = (label: string, action: () => void, active = false) => (
    <button key={label} onClick={action}
      className={`px-3 py-2 rounded hover:bg-blue-100 text-sm ${
        active ? "bg-blue-100 text-blue-700" : "bg-white"
      }`}>
      {label}
    </button>
  );

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-white border-b p-4 flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Personal Editor</h1>
          <p className="text-xs text-slate-500">My Workspace</p>
        </div>
        <div className="flex gap-2">
          <button onClick={newDocument}
            className="border rounded-lg px-4 py-2">+ New</button>
          <button onClick={saveDocument}
            className="bg-blue-600 text-white rounded-lg px-4 py-2">
            Save Document
          </button>
          <button onClick={async () => {
            if (!supabase) return;
            await supabase.auth.signOut();
          }}
            className="border rounded-lg px-4 py-2">Logout</button>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-76px)]">
        <aside className="w-64 bg-white border-r p-4 shrink-0 hidden md:block">
          <h2 className="font-bold mb-4">My Documents</h2>
          <button onClick={newDocument}
            className="w-full bg-blue-50 text-blue-700 p-2 rounded-lg mb-3">
            + Create document
          </button>
          {docs.map(doc => (
            <button key={doc.id}
              onClick={() => setSelected(doc)}
              className={`block w-full text-left p-3 rounded-lg mb-1 text-sm ${
                selected?.id === doc.id ? "bg-blue-100" : "hover:bg-slate-100"
              }`}>
              {doc.title}
            </button>
          ))}
        </aside>

        <section className="flex-1 min-w-0 p-4 md:p-8">
          <div className="max-w-5xl mx-auto bg-white rounded-xl shadow-sm">
            <div className="p-4 border-b">
              <input value={title} onChange={e => setTitle(e.target.value)}
                className="text-2xl font-semibold w-full outline-none"
                placeholder="Document title" />
            </div>

            <div className="flex flex-wrap gap-1 p-3 border-b bg-slate-50">
              {tool("Undo", () => editor?.chain().focus().undo().run())}
              {tool("Redo", () => editor?.chain().focus().redo().run())}
              {tool("B", () => editor?.chain().focus().toggleBold().run(),
                !!editor?.isActive("bold"))}
              {tool("I", () => editor?.chain().focus().toggleItalic().run(),
                !!editor?.isActive("italic"))}
              {tool("U", () => editor?.chain().focus().toggleUnderline().run(),
                !!editor?.isActive("underline"))}
              {tool("H1", () => editor?.chain().focus().toggleHeading({level:1}).run())}
              {tool("H2", () => editor?.chain().focus().toggleHeading({level:2}).run())}
              {tool("Paragraph", () => editor?.chain().focus().setParagraph().run())}
              {tool("Left", () => editor?.chain().focus().setTextAlign("left").run())}
              {tool("Center", () => editor?.chain().focus().setTextAlign("center").run())}
              {tool("Right", () => editor?.chain().focus().setTextAlign("right").run())}
              {tool("Bullet list", () => editor?.chain().focus().toggleBulletList().run())}
              {tool("Number list", () => editor?.chain().focus().toggleOrderedList().run())}
              {tool("Quote", () => editor?.chain().focus().toggleBlockquote().run())}
              {tool("Table", () => editor?.chain().focus().insertTable({
                rows: 3, cols: 3, withHeaderRow: true
              }).run())}
              {tool("Image URL", () => {
                const url = window.prompt("Enter image URL");
                if (url) editor?.chain().focus().setImage({src:url}).run();
              })}
            </div>

            <EditorContent editor={editor} />

            <div className="border-t p-3 flex justify-between text-xs text-slate-500">
              <span>Personal Workspace</span>
              <span>{editor?.storage.characterCount?.characters?.() ?? ""} </span>
            </div>
            <div className="border-t p-4 flex justify-between items-center">
              <p className="text-sm text-slate-500">{message}</p>
              <div className="flex gap-2">
                {selected && <button onClick={deleteDocument}
                  className="border border-red-300 text-red-600 rounded-lg px-3 py-2">
                  Delete
                </button>}
                <button onClick={saveDocument}
                  className="bg-blue-600 text-white rounded-lg px-5 py-2">
                  Save
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}




