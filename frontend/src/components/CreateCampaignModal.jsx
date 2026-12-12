import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";

export default function CreateCampaignModal({ onClose, onCreate, busy }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Infrastructure");
  const [goalEth, setGoalEth] = useState("3");
  const [durationDays, setDurationDays] = useState("7");
  const [milestones, setMilestones] = useState([
    { title: "MVP & Smart Contracts", percentage: 40 },
    { title: "Security Audit & Launch", percentage: 60 },
  ]);
  const [error, setError] = useState("");

  const totalPct = milestones.reduce((acc, m) => acc + Number(m.percentage || 0), 0);

  function addMilestone() {
    if (milestones.length >= 5) return;
    setMilestones([...milestones, { title: "", percentage: 0 }]);
  }

  function removeMilestone(idx) {
    if (milestones.length <= 1) return;
    setMilestones(milestones.filter((_, i) => i !== idx));
  }

  function updateMilestone(idx, field, value) {
    setMilestones(
      milestones.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!title.trim()) return setError("Campaign title is required.");
    if (Number(goalEth) <= 0) return setError("Goal must be greater than 0 ETH.");
    if (Number(durationDays) <= 0) return setError("Duration must be at least 1 day.");
    if (totalPct !== 100) return setError("Milestone percentages must sum to 100%.");
    if (milestones.some((m) => !m.title.trim() || Number(m.percentage) <= 0)) {
      return setError("Each milestone needs a title and a percentage > 0.");
    }

    await onCreate({
      title: title.trim(),
      description: description.trim(),
      category,
      goalEth,
      durationSeconds: Math.round(Number(durationDays) * 86400),
      milestoneTitles: milestones.map((m) => m.title.trim()),
      milestonePercentages: milestones.map((m) => Number(m.percentage)),
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Launch New Campaign</h2>
          <button className="close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="form-group">
            <label>Campaign Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Decentralized Compute Mesh"
              required
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you are building and how escrow funds will be used..."
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="Infrastructure">Infrastructure</option>
                <option value="DeFi">DeFi</option>
                <option value="Climate">Climate</option>
                <option value="Research">Research</option>
                <option value="Gaming">Gaming</option>
                <option value="Social">Social</option>
              </select>
            </div>
            <div className="form-group">
              <label>Funding Goal (ETH)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={goalEth}
                onChange={(e) => setGoalEth(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Duration (Days)</label>
            <input
              type="number"
              min="1"
              max="365"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label>
                Escrow Milestones (Total: {totalPct}%{" "}
                {totalPct === 100 ? "✓" : "— must equal 100%"})
              </label>
              {milestones.length < 5 && (
                <button type="button" className="btn btn-secondary" onClick={addMilestone} style={{ padding: "5px 10px", fontSize: "0.78rem" }}>
                  <Plus size={14} /> Add
                </button>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {milestones.map((m, idx) => (
                <div key={idx} className="milestone-row">
                  <input
                    placeholder={`Milestone ${idx + 1} title`}
                    value={m.title}
                    onChange={(e) => updateMilestone(idx, "title", e.target.value)}
                  />
                  <input
                    type="number"
                    min="1"
                    max="100"
                    placeholder="%"
                    value={m.percentage}
                    onChange={(e) => updateMilestone(idx, "percentage", e.target.value)}
                  />
                  <button
                    type="button"
                    className="close-btn"
                    onClick={() => removeMilestone(idx)}
                    disabled={milestones.length <= 1}
                    title="Remove milestone"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div style={{ color: "#fda4af", fontSize: "0.85rem" }}>{error}</div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Confirming on Chain..." : "Deploy Campaign"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
