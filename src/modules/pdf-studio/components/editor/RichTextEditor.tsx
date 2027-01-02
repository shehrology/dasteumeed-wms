import React, { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextStyle from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import TextAlign from "@tiptap/extension-text-align";
import Link from "@tiptap/extension-link";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Indent,
  Outdent,
  Table as TableIcon,
  Link as LinkIcon,
  Undo2,
  Redo2,
  RemoveFormatting,
} from "lucide-react";

const FontSize = Extension.create({
  name: "fontSize",
  addOptions() {
    return { types: ["textStyle"] };
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => el.style.fontSize || null,
            renderHTML: (attrs) =>
              attrs.fontSize ? { style: `font-size: ${attrs.fontSize}` } : {},
          },
        },
      },
    ];
  },
});

const TextDirectionAndIndent = Extension.create({
  name: "textDirectionAndIndent",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          dir: {
            default: "auto",
            parseHTML: (el) => el.getAttribute("dir") || "auto",
            renderHTML: (attrs) => ({ dir: attrs.dir || "auto" }),
          },
          indent: {
            default: 0,
            parseHTML: (el) => parseInt(el.getAttribute("data-indent") || "0", 10) || 0,
            renderHTML: (attrs) => {
              const level = Number(attrs.indent || 0);
              if (level <= 0) return {};
              return {
                "data-indent": String(level),
                style: `padding-inline-start: ${level * 24}px`,
              };
            },
          },
        },
      },
    ];
  },
});

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  contentClassName?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  contentClassName = "text-xs",
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      FontFamily,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Link.configure({ openOnClick: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      TextDirectionAndIndent,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          `prose-editor min-h-[220px] max-h-[380px] overflow-y-auto p-3 ${contentClassName} leading-relaxed focus:outline-none`,
      },
    },
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || "<p></p>", false);
    }
  }, [value, editor]);

  if (!editor) return null;

  const setFontSize = (size: string) => {
    if (!size) {
      editor.chain().focus().unsetMark("textStyle").run();
      return;
    }
    editor.chain().focus().setMark("textStyle", { fontSize: size }).run();
  };

  const setDirection = (dir: "auto" | "ltr" | "rtl") => {
    editor.chain().focus().updateAttributes("paragraph", { dir }).run();
    editor.chain().focus().updateAttributes("heading", { dir }).run();
  };

  const changeIndent = (delta: number) => {
    const current =
      Number(editor.getAttributes("paragraph").indent || editor.getAttributes("heading").indent || 0);
    const next = Math.max(0, Math.min(6, current + delta));
    editor.chain().focus().updateAttributes("paragraph", { indent: next }).run();
    editor.chain().focus().updateAttributes("heading", { indent: next }).run();
  };

  const setLink = () => {
    const prev = editor.getAttributes("link").href || "";
    const url = window.prompt("Enter URL (leave blank to remove link):", prev);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const btn = (active: boolean) =>
    `p-1.5 rounded border text-xs cursor-pointer transition ${
      active
        ? "bg-[#065F46] text-white border-[#065F46]"
        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-100"
    }`;

  return (
    <div className="border border-gray-300 rounded-md overflow-hidden bg-white">
      <div className="bg-gray-50 border-b border-gray-200 p-1.5 flex flex-wrap items-center gap-1">
        <select
          title="Font Family"
          onChange={(e) =>
            e.target.value
              ? editor.chain().focus().setFontFamily(e.target.value).run()
              : editor.chain().focus().unsetFontFamily().run()
          }
          className="h-7 px-1.5 text-[11px] border border-gray-200 rounded bg-white text-gray-700"
          defaultValue=""
        >
          <option value="">Default Font</option>
          <option value="Inter, sans-serif">Inter / Sans</option>
          <option value="Calibri, sans-serif">Calibri</option>
          <option value="Georgia, serif">Georgia</option>
          <option value="'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif">Urdu Nastaliq</option>
        </select>

        <select
          title="Font Size"
          onChange={(e) => setFontSize(e.target.value)}
          className="h-7 px-1.5 text-[11px] border border-gray-200 rounded bg-white text-gray-700"
          defaultValue=""
        >
          <option value="">Size</option>
          <option value="11px">11px</option>
          <option value="12px">12px</option>
          <option value="14px">14px</option>
          <option value="16px">16px</option>
          <option value="18px">18px</option>
          <option value="20px">20px</option>
        </select>

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="Bold" onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive("bold"))}>
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Italic" onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive("italic"))}>
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Underline" onClick={() => editor.chain().focus().toggleUnderline().run()} className={btn(editor.isActive("underline"))}>
          <UnderlineIcon className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Strikethrough" onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive("strike"))}>
          <Strikethrough className="w-3.5 h-3.5" />
        </button>

        <label title="Text Color" className="flex items-center px-1 h-7 border border-gray-200 rounded bg-white cursor-pointer text-[11px] text-gray-700">
          A
          <input
            type="color"
            defaultValue="#111827"
            onChange={(e) => editor.chain().focus().setColor(e.target.value).run()}
            className="w-4 h-4 ml-1 border-0 bg-transparent cursor-pointer"
          />
        </label>

        <label title="Highlight Color" className="flex items-center px-1 h-7 border border-gray-200 rounded bg-white cursor-pointer text-[11px] text-gray-700">
          HL
          <input
            type="color"
            defaultValue="#FEF08A"
            onChange={(e) => editor.chain().focus().toggleHighlight({ color: e.target.value }).run()}
            className="w-4 h-4 ml-1 border-0 bg-transparent cursor-pointer"
          />
        </label>

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="Align Left" onClick={() => editor.chain().focus().setTextAlign("left").run()} className={btn(editor.isActive({ textAlign: "left" }))}>
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Align Center" onClick={() => editor.chain().focus().setTextAlign("center").run()} className={btn(editor.isActive({ textAlign: "center" }))}>
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Align Right" onClick={() => editor.chain().focus().setTextAlign("right").run()} className={btn(editor.isActive({ textAlign: "right" }))}>
          <AlignRight className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Justify" onClick={() => editor.chain().focus().setTextAlign("justify").run()} className={btn(editor.isActive({ textAlign: "justify" }))}>
          <AlignJustify className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="Bullet List" onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive("bulletList"))}>
          <List className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Numbered List" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive("orderedList"))}>
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Increase Indent" onClick={() => changeIndent(1)} className={btn(false)}>
          <Indent className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Decrease Indent" onClick={() => changeIndent(-1)} className={btn(false)}>
          <Outdent className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="LTR (English)" onClick={() => setDirection("ltr")} className="px-1.5 h-7 rounded border border-gray-200 bg-white hover:bg-gray-100 text-[10px] font-semibold">
          LTR
        </button>
        <button type="button" title="RTL (Urdu)" onClick={() => setDirection("rtl")} className="px-1.5 h-7 rounded border border-gray-200 bg-white hover:bg-gray-100 text-[10px] font-semibold">
          RTL
        </button>
        <button type="button" title="Auto Direction" onClick={() => setDirection("auto")} className="px-1.5 h-7 rounded border border-gray-200 bg-white hover:bg-gray-100 text-[10px] font-semibold">
          Auto
        </button>

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="Insert / Edit Link" onClick={setLink} className={btn(editor.isActive("link"))}>
          <LinkIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Insert Table (3x3)"
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          className={btn(editor.isActive("table"))}
        >
          <TableIcon className="w-3.5 h-3.5" />
        </button>

        {editor.isActive("table") && (
          <div className="flex items-center gap-1 ml-1">
            <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()} className="px-1.5 h-7 text-[10px] border rounded bg-white hover:bg-gray-100">+Row</button>
            <button type="button" onClick={() => editor.chain().focus().deleteRow().run()} className="px-1.5 h-7 text-[10px] border rounded bg-white hover:bg-gray-100">-Row</button>
            <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()} className="px-1.5 h-7 text-[10px] border rounded bg-white hover:bg-gray-100">+Col</button>
            <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()} className="px-1.5 h-7 text-[10px] border rounded bg-white hover:bg-gray-100">-Col</button>
            <button type="button" onClick={() => editor.chain().focus().deleteTable().run()} className="px-1.5 h-7 text-[10px] border rounded bg-red-50 text-red-700 hover:bg-red-100">Del Table</button>
          </div>
        )}

        <span className="w-px h-5 bg-gray-300 mx-0.5" />

        <button type="button" title="Undo" onClick={() => editor.chain().focus().undo().run()} className={btn(false)}>
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" title="Redo" onClick={() => editor.chain().focus().redo().run()} className={btn(false)}>
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Clear Formatting"
          onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()}
          className={btn(false)}
        >
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>
      </div>

      <EditorContent editor={editor} />
    </div>
  );
};


