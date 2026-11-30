import React, { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold, Italic, Underline as UnderlineIcon, List, ListOrdered, Undo2, Redo2,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════
   ESSAY EDITOR
   Rich text input for essay-type exam questions. Stores/returns HTML
   (editor.getHTML()), which is what the marking screens
   (teacher/Marking.jsx, teacher/AllQuestionsMarking.jsx) and
   AdminEAssessments' review view already render; plain-text answers
   from before this editor existed still display as before.

   Kept deliberately minimal (bold/italic/underline/lists/undo-redo):
   an exam answer doesn't need headings, tables, images or links.
═══════════════════════════════════════════════════════════ */

const EDITOR_CSS = `
.ee-box { border: 1px solid var(--border); border-radius: var(--radius-sm, 10px); background: var(--card); overflow: hidden; transition: border-color .15s ease, box-shadow .15s ease; }
.ee-box:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-tint); }
.ee-box[data-disabled="true"] { background: var(--hover); }
.ee-toolbar { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; padding: 6px 8px; border-bottom: 1px solid var(--border); background: var(--card); }
.ee-btn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 6px; border: 0; background: transparent; color: var(--text-secondary); cursor: pointer; transition: background .15s ease, color .15s ease; }
.ee-btn:hover:not(:disabled) { background: var(--hover); color: var(--text); }
.ee-btn[aria-pressed="true"] { background: var(--primary-tint); color: var(--primary); }
.ee-btn:disabled { opacity: .45; cursor: not-allowed; }
.ee-sep { width: 1px; height: 18px; background: var(--border); margin: 0 4px; }
.ee-content { min-height: 180px; max-height: 420px; overflow-y: auto; padding: 12px 14px; font-size: 14px; color: var(--text); }
.ee-content .ProseMirror { outline: none; min-height: 156px; }
.ee-content .ProseMirror p { margin: 0 0 8px; line-height: 1.6; }
.ee-content .ProseMirror p:last-child { margin-bottom: 0; }
.ee-content .ProseMirror ul, .ee-content .ProseMirror ol { padding-left: 22px; margin: 0 0 8px; }
.ee-content .ProseMirror p.is-editor-empty:first-child::before {
  content: attr(data-placeholder); float: left; color: var(--text-muted); pointer-events: none; height: 0;
}
`;

export default function EssayEditor({ value, onChange, disabled = false, placeholder = "Type your answer here…" }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
      }),
      Underline,
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    editable: !disabled,
    onUpdate: ({ editor }) => {
      // Store "" instead of Tiptap's empty-paragraph HTML so an untouched
      // question still counts as unanswered (same as the old textarea).
      const html = editor.getHTML();
      onChange(html === "<p></p>" ? "" : html);
    },
  });

  // Keep the editor in sync if `value` changes from outside (e.g. restoring
  // a saved answer after a reload) without fighting the student's typing.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const incoming = value || "";
    if (incoming !== current && !(incoming === "" && current === "<p></p>")) {
      editor.commands.setContent(incoming, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [disabled, editor]);

  if (!editor) return null;

  // Plain function (not a component) so the buttons are not remounted on every keystroke.
  const toolbarBtn = ({ key, onClick, active, off, label, Icon }) => (
    <button
      key={key}
      type="button"
      className="ee-btn"
      onClick={onClick}
      disabled={disabled || off}
      aria-label={label}
      aria-pressed={active ? "true" : undefined}
      title={label}
    >
      <Icon size={15} />
    </button>
  );

  return (
    <div className="ee-box" data-disabled={disabled ? "true" : undefined}>
      <style>{EDITOR_CSS}</style>
      <div className="ee-toolbar" role="toolbar" aria-label="Formatting">
        {toolbarBtn({ key: "b", label: "Bold", Icon: Bold, active: editor.isActive("bold"), onClick: () => editor.chain().focus().toggleBold().run() })}
        {toolbarBtn({ key: "i", label: "Italic", Icon: Italic, active: editor.isActive("italic"), onClick: () => editor.chain().focus().toggleItalic().run() })}
        {toolbarBtn({ key: "u", label: "Underline", Icon: UnderlineIcon, active: editor.isActive("underline"), onClick: () => editor.chain().focus().toggleUnderline().run() })}
        <span className="ee-sep" />
        {toolbarBtn({ key: "ul", label: "Bulleted list", Icon: List, active: editor.isActive("bulletList"), onClick: () => editor.chain().focus().toggleBulletList().run() })}
        {toolbarBtn({ key: "ol", label: "Numbered list", Icon: ListOrdered, active: editor.isActive("orderedList"), onClick: () => editor.chain().focus().toggleOrderedList().run() })}
        <span className="ee-sep" />
        {toolbarBtn({ key: "undo", label: "Undo", Icon: Undo2, off: !editor.can().undo(), onClick: () => editor.chain().focus().undo().run() })}
        {toolbarBtn({ key: "redo", label: "Redo", Icon: Redo2, off: !editor.can().redo(), onClick: () => editor.chain().focus().redo().run() })}
      </div>
      <EditorContent editor={editor} className="ee-content" />
    </div>
  );
}
