"use client";

import { useState } from "react";

type Option = { id: string; name: string };

export default function TeamEpicFields({ teams, epics, initialTeam, initialEpic, fixedTeam }: {
  teams: Option[];
  epics: (Option & { teamId: string | null })[];
  initialTeam: string;
  initialEpic: string;
  fixedTeam: boolean;
}) {
  const [team, setTeam] = useState(initialTeam);
  const options = epics.filter(epic => (epic.teamId ?? "") === team);
  const style = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50";
  return (
    <>
      <label className="grid min-w-0 gap-2">
        <span className="text-sm font-medium text-slate-700">Team</span>
        <select name="teamId" value={team} disabled={fixedTeam} onChange={e => setTeam(e.target.value)} className={style}>
          <option value="">No team</option>
          {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-2 md:col-span-2">
        <span className="text-sm font-medium text-slate-700">Epic</span>
        <select key={team} name="epicId" defaultValue={team === initialTeam ? initialEpic : ""} className={style}>
          <option value="">No epic</option>
          {options.map(epic => <option key={epic.id} value={epic.id}>{epic.name}</option>)}
        </select>
        {!options.length && <span className="text-xs text-slate-500">Create an epic on the Tasks page to group related work.</span>}
      </label>
    </>
  );
}
