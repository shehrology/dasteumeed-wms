import React, { useState, useEffect, useRef } from "react";
import { Search, Plus, X, Check, Pencil, Trash2, ChevronDown } from "lucide-react";
import type { DeliveryPerson } from "../../types/document";

const STORAGE_KEY = "dasteumeed_delivery_personnel_v2";

const INITIAL_PERSONNEL: DeliveryPerson[] = [
  { id: "dp-1", name: "Ahmar Noor", fatherName: "Noor Bahadur", mobile: "0312-8682091" },
  { id: "dp-2", name: "Faisal Khan", fatherName: "Hamid Khan", mobile: "0314-6939664" },
  { id: "dp-3", name: "Danyal Khan", fatherName: "Hamid Khan", mobile: "0311-9248972" },
  { id: "dp-4", name: "Shehryar Khan", fatherName: "Lal Bahadur", mobile: "0308-5000355" },
  { id: "dp-5", name: "Danyal Siraj", fatherName: "Muhammad Siraj", mobile: "0316-9118622" },
  { id: "dp-6", name: "Komail Ali Khan", fatherName: "Hameed Ur Rehman", mobile: "0340-1820187" },
  { id: "dp-7", name: "Shahbaz Yousafzai", fatherName: "Khalid Khan", mobile: "0307-5660554" },
  { id: "dp-8", name: "Shayan Ali Khan", fatherName: "Murad Ali", mobile: "0320-9063160" },
];

function loadPersonnel(): DeliveryPerson[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PERSONNEL;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return INITIAL_PERSONNEL;
  } catch {
    return INITIAL_PERSONNEL;
  }
}

interface DeliveryPersonnelSelectProps {
  selected: DeliveryPerson[];
  onChange: (next: DeliveryPerson[]) => void;
}

export const DeliveryPersonnelSelect: React.FC<DeliveryPersonnelSelectProps> = ({
  selected,
  onChange,
}) => {
  const [personnel, setPersonnel] = useState<DeliveryPerson[]>(loadPersonnel);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [fatherInput, setFatherInput] = useState("");
  const [mobileInput, setMobileInput] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(personnel));
    } catch {
      // Ignore storage quota errors
    }
  }, [personnel]);

  useEffect(() => {
    const handleOutside = (e: Event) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, []);

  const filtered = personnel.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.fatherName.toLowerCase().includes(q) ||
      p.mobile.toLowerCase().includes(q)
    );
  });

  const isSelected = (id: string) => selected.some((s) => s.id === id);

  const toggleSelect = (person: DeliveryPerson) => {
    if (isSelected(person.id)) {
      onChange(selected.filter((s) => s.id !== person.id));
    } else {
      onChange([...selected, person]);
    }
  };

  const removeSelected = (id: string) => {
    onChange(selected.filter((s) => s.id !== id));
  };

  const openAddForm = () => {
    setEditingId(null);
    setNameInput("");
    setFatherInput("");
    setMobileInput("");
    setFormOpen(true);
  };

  const openEditForm = (person: DeliveryPerson, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(person.id);
    setNameInput(person.name);
    setFatherInput(person.fatherName);
    setMobileInput(person.mobile);
    setFormOpen(true);
  };

  const handleDeletePerson = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPersonnel((prev) => prev.filter((p) => p.id !== id));
    if (isSelected(id)) {
      onChange(selected.filter((s) => s.id !== id));
    }
  };

  const handleSaveForm = () => {
    const cleanName = nameInput.trim();
    const cleanFather = fatherInput.trim();
    const cleanMobile = mobileInput.trim();
    if (!cleanName || !cleanFather || !cleanMobile) {
      alert("Please fill Name, Father's Name, and Mobile Number.");
      return;
    }

    if (editingId) {
      const updated: DeliveryPerson = {
        id: editingId,
        name: cleanName,
        fatherName: cleanFather,
        mobile: cleanMobile,
      };
      setPersonnel((prev) => prev.map((p) => (p.id === editingId ? updated : p)));
      if (isSelected(editingId)) {
        onChange(selected.map((s) => (s.id === editingId ? updated : s)));
      }
    } else {
      const created: DeliveryPerson = {
        id: `dp-${Date.now()}`,
        name: cleanName,
        fatherName: cleanFather,
        mobile: cleanMobile,
      };
      setPersonnel((prev) => [...prev, created]);
      onChange([...selected, created]);
    }

    setFormOpen(false);
    setEditingId(null);
    setNameInput("");
    setFatherInput("");
    setMobileInput("");
  };

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <div className="flex items-center justify-between">
        <label className="block text-[11px] font-semibold text-gray-700">
          Authorized Representative / Delivery Person
        </label>
        <button
          type="button"
          onClick={openAddForm}
          className="flex items-center gap-1 text-[11px] font-semibold text-[#065F46] hover:underline cursor-pointer"
        >
          <Plus className="w-3 h-3" /> Add Delivery Person
        </button>
      </div>

      {/* Selected Chips + Dropdown Trigger */}
      <div
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[34px] border rounded px-2 py-1.5 bg-white cursor-pointer flex items-center justify-between gap-2"
      >
        <div className="flex flex-wrap gap-1.5 flex-1">
          {selected.length === 0 ? (
            <span className="text-xs text-gray-400">Select one or more delivery persons...</span>
          ) : (
            selected.map((person) => (
              <span
                key={person.id}
                className="inline-flex items-center gap-1 bg-[#ECFDF5] text-[#065F46] border border-[#065F46]/30 rounded px-2 py-0.5 text-[11px] font-medium"
              >
                {person.name}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeSelected(person.id);
                  }}
                  className="hover:text-red-600 cursor-pointer"
                  aria-label={`Remove ${person.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-gray-500 shrink-0" />
      </div>

      {/* Searchable Dropdown List */}
      {open && (
        <div className="absolute left-0 right-0 z-40 bg-white border border-gray-300 rounded-md shadow-lg mt-1 overflow-hidden">
          <div className="p-2 border-b border-gray-200 flex items-center gap-1.5 bg-gray-50">
            <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, father's name, or mobile..."
              className="w-full text-xs bg-transparent focus:outline-none"
              autoFocus={typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches}
            />
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-gray-500">No matching delivery person found.</div>
            ) : (
              filtered.map((person) => {
                const checked = isSelected(person.id);
                return (
                  <div
                    key={person.id}
                    onClick={() => toggleSelect(person)}
                    className={`px-2.5 py-2 text-xs cursor-pointer flex items-center justify-between gap-2 hover:bg-gray-50 ${
                      checked ? "bg-[#ECFDF5]/60" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked ? "bg-[#065F46] border-[#065F46] text-white" : "border-gray-300 bg-white"
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 truncate">{person.name}</p>
                        <p className="text-[11px] text-gray-500 truncate">
                          S/O {person.fatherName} &nbsp;|&nbsp; {person.mobile}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="Edit"
                        onClick={(e) => openEditForm(person, e)}
                        className="p-1 text-gray-400 hover:text-[#065F46] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={(e) => handleDeletePerson(person.id, e)}
                        className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Inline Add / Edit Delivery Person Form */}
      {formOpen && (
        <div className="border border-gray-300 rounded-md p-2.5 bg-gray-50 space-y-2">
          <p className="text-[11px] font-bold text-[#065F46]">
            {editingId ? "Edit Delivery Person" : "Add New Delivery Person"}
          </p>
          <input
            type="text"
            placeholder="Delivery Person Name"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="w-full border rounded px-2 py-1.5 text-xs bg-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Father's Name"
              value={fatherInput}
              onChange={(e) => setFatherInput(e.target.value)}
              className="w-full border rounded px-2 py-1.5 text-xs bg-white"
            />
            <input
              type="text"
              placeholder="Mobile Number (e.g. 0308-5000355)"
              value={mobileInput}
              onChange={(e) => setMobileInput(e.target.value)}
              className="w-full border rounded px-2 py-1.5 text-xs bg-white"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="px-2.5 py-1 text-xs rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveForm}
              className="px-3 py-1 text-xs rounded bg-[#065F46] text-white font-semibold hover:bg-[#064E3B] cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};


