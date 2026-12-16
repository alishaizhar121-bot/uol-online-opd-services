"use client";

import React from "react";
import { ExternalLink, Video, X } from "lucide-react";

interface JitsiMeetPanelProps {
  roomId: string;
  displayName: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeLabel?: string;
}

export function JitsiMeetPanel({
  roomId,
  displayName,
  title,
  subtitle,
  onClose,
  closeLabel = "Close Video",
}: JitsiMeetPanelProps) {
  const cleanRoom = encodeURIComponent(roomId);
  const cleanName = encodeURIComponent(displayName || "UOL OPD Participant");
  const jitsiUrl = `https://meet.jit.si/${cleanRoom}#config.prejoinPageEnabled=false&userInfo.displayName=${cleanName}`;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm overflow-hidden print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-800 px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-emerald-800">
            <Video className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold">{title}</div>
            {subtitle && (
              <div className="text-xs text-emerald-100" dir="ltr">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={jitsiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>New Tab</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>{closeLabel}</span>
          </button>
        </div>
      </div>

      <div className="aspect-video w-full bg-slate-900">
        <iframe
          src={jitsiUrl}
          title={title}
          className="h-full w-full border-0"
          allow="camera; microphone; fullscreen; display-capture; autoplay"
        />
      </div>
    </div>
  );
}
