import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  listLensFiles,
  listLensBranches,
  type LensFileEntry,
} from "../services/github-lens";
import type { ForkBranch } from "../services/github";
import "./LensList.css";

interface Props {
  token: string;
  username: string;
}

interface ParsedBranch {
  type: "edit" | "new";
  manufacturer: string;
  model: string;
}

function parseLensBranch(branch: ForkBranch): ParsedBranch | null {
  for (const prefix of ["lens/edit/", "lens/new/"] as const) {
    if (branch.name.startsWith(prefix)) {
      const rest = branch.name.slice(prefix.length);
      const parts = rest.split("/");
      if (parts.length === 2) {
        return {
          type: prefix.includes("edit") ? "edit" : "new",
          manufacturer: parts[0],
          model: parts[1],
        };
      }
    }
  }
  return null;
}

export default function LensList({ token, username }: Props) {
  const [lenses, setLenss] = useState<LensFileEntry[]>([]);
  const [editBranches, setEditBranches] = useState<ParsedBranch[]>([]);
  const [newBranches, setNewBranches] = useState<ParsedBranch[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [lensFiles, branches] = await Promise.all([
          listLensFiles(token),
          listLensBranches(token, username).catch(() => [] as ForkBranch[]),
        ]);

        if (!cancelled) {
          setLenss(lensFiles);

          const edits: ParsedBranch[] = [];
          const news: ParsedBranch[] = [];
          for (const branch of branches) {
            const parsed = parseLensBranch(branch);
            if (parsed?.type === "edit") edits.push(parsed);
            if (parsed?.type === "new") news.push(parsed);
          }
          setEditBranches(edits);
          setNewBranches(news);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load lenses");
          setLoading(false);
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [token, username]);

  if (loading) return <div className="loading">Loading lenses...</div>;
  if (error) return <div className="error-screen"><p>{error}</p></div>;

  const lowerFilter = filter.toLowerCase();
  const filteredLenss = lowerFilter
    ? lenses.filter(
        (c) =>
          c.manufacturer.toLowerCase().includes(lowerFilter) ||
          c.model.toLowerCase().includes(lowerFilter),
      )
    : lenses;

  // Group by manufacturer
  const grouped = new Map<string, LensFileEntry[]>();
  for (const lens of filteredLenss) {
    const list = grouped.get(lens.manufacturerSlug) ?? [];
    list.push(lens);
    grouped.set(lens.manufacturerSlug, list);
  }

  const publishedKeys = new Set(lenses.map((c) => `${c.manufacturerSlug}/${c.modelSlug}`));
  const unsubmitted = newBranches.filter(
    (b) => !publishedKeys.has(`${b.manufacturer}/${b.model}`),
  );

  return (
    <div className="lens-list">
      <div className="lens-list-header">
        <h2>Lens Pages</h2>
        <Link to="/lenses/new" className="btn-primary">New lens</Link>
      </div>

      <input
        type="text"
        className="lens-filter"
        placeholder="Filter lenses..."
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      {editBranches.length > 0 && (
        <section className="lens-section">
          <h3 className="lens-section-title">Edits in Progress</h3>
          <div className="lens-cards">
            {editBranches.map((b) => (
              <Link
                key={`${b.manufacturer}/${b.model}`}
                to={`/lenses/${b.manufacturer}/${b.model}`}
                className="lens-card lens-card--edit"
              >
                <div className="lens-card-title">{b.manufacturer} / {b.model}</div>
                <div className="lens-card-badge lens-card-badge--edit">Editing</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {unsubmitted.length > 0 && (
        <section className="lens-section">
          <h3 className="lens-section-title">Unsubmitted Lenss</h3>
          <div className="lens-cards">
            {unsubmitted.map((b) => (
              <Link
                key={`${b.manufacturer}/${b.model}`}
                to={`/lenses/${b.manufacturer}/${b.model}`}
                className="lens-card lens-card--new"
              >
                <div className="lens-card-title">{b.manufacturer} / {b.model}</div>
                <div className="lens-card-badge lens-card-badge--new">Draft</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="lens-section">
        <h3 className="lens-section-title">Published ({filteredLenss.length})</h3>
        {[...grouped.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([mfg, cams]) => (
            <div key={mfg} className="lens-manufacturer-group">
              <h4 className="lens-manufacturer-name">{mfg}</h4>
              <div className="lens-cards">
                {cams
                  .sort((a, b) => a.modelSlug.localeCompare(b.modelSlug))
                  .map((c) => (
                    <Link
                      key={`${c.manufacturerSlug}/${c.modelSlug}`}
                      to={`/lenses/${c.manufacturerSlug}/${c.modelSlug}`}
                      className="lens-card"
                    >
                      <div className="lens-card-title">{c.modelSlug}</div>
                    </Link>
                  ))}
              </div>
            </div>
          ))}
      </section>
    </div>
  );
}
