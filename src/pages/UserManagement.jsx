import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import API from "../api";
import { Users, Download, Upload, FileSpreadsheet, X } from "lucide-react";
import { Screen, PageHeader, Panel, Button, Toast } from "../components/dashboard/DashboardKit";

export default function UserManagement() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState(null);
  const inputRef = useRef(null);

  const notify = (msg, type = "success") => {
    setToast({ msg, type, id: Date.now() });
    setTimeout(() => setToast(null), 3200);
  };

  // Download template
  const downloadTemplate = () => {
    const templateData = [
      { username: "student1", password: "1234", role: "student" },
      { username: "teacher1", password: "1234", role: "teacher" },
      { username: "admin1", password: "1234", role: "admin" },
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(wb, ws, "Users");

    XLSX.writeFile(wb, "asumbi_users_template.xlsx");
  };

  // Upload Excel file
  const uploadFile = async () => {
    if (!file) {
      notify("Choose a file first.", "error");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    try {
      await API.post("/users/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      notify("Users uploaded.");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      console.log(err);
      notify(err?.response?.data?.message || "Upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  };

  return (
    <Screen>
      <Toast toast={toast} />
      <PageHeader
        title="User management"
        Icon={Users}
        desc="Add users in bulk from an Excel sheet."
        actions={<Button Icon={Download} onClick={downloadTemplate}>Download template</Button>}
      />

      <div className="dc-grid dc-grid-main">
        <Panel title="Upload users" Icon={Upload} delay={0}>
          <label
            htmlFor="users-file"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            style={{
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8,
              padding: "36px 20px", textAlign: "center", cursor: "pointer",
              border: `1px dashed ${dragging ? "var(--primary)" : "var(--border-strong)"}`,
              background: dragging ? "var(--primary-tint)" : "var(--hover)",
              borderRadius: "var(--radius-sm)", transition: "background .15s, border-color .15s",
            }}
          >
            <span className="dc-head-icon" style={{ width: 40, height: 40 }}><FileSpreadsheet size={18} /></span>
            <span style={{ fontSize: 14, fontWeight: 500 }}>{file ? file.name : "Drop an .xlsx file here or click to choose"}</span>
            <span className="dc-muted" style={{ fontSize: 12.5 }}>
              {file ? `${(file.size / 1024).toFixed(1)} KB` : "Columns: username, password, role"}
            </span>
            <input
              id="users-file"
              ref={inputRef}
              type="file"
              accept=".xlsx"
              onChange={(e) => setFile(e.target.files[0] || null)}
              style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
            />
          </label>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
            {file && (
              <Button variant="ghost" Icon={X} disabled={uploading} onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }}>
                Clear
              </Button>
            )}
            <Button variant="primary" Icon={Upload} loading={uploading} disabled={!file || uploading} onClick={uploadFile}>
              {uploading ? "Uploading…" : "Upload users"}
            </Button>
          </div>
        </Panel>

        <Panel title="How it works" delay={1}>
          <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10, fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            <li>Download the template. It has one example row per role.</li>
            <li>Fill in one user per row. Role is <span className="dc-badge">student</span>, <span className="dc-badge">teacher</span> or <span className="dc-badge">admin</span>.</li>
            <li>Upload the file. Each user signs in with the username and password from the sheet.</li>
          </ol>
        </Panel>
      </div>
    </Screen>
  );
}
