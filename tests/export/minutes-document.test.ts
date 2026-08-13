import { describe, expect, it } from "vitest";
import {
  documentFileName,
  escapeHtml,
  formatDate,
  renderMinutesDocument,
  type DocumentStrings,
} from "@/features/export/minutes-document";
import type { Meeting } from "@/features/meeting/model/types";

const strings: DocumentStrings = {
  minutesTitle: "Ata",
  agenda: "Pauta",
  actions: "Ações",
  attendees: "Participantes",
  location: "Local",
  link: "Link",
  time: "Hora",
  item: "Item",
  owner: "Responsável",
  duration: "Tempo",
  notes: "Decisões / observações",
  action: "Ação",
  due: "Prazo",
  total: "Total",
  untitledItem: (n) => `Item ${n}`,
};

const meeting: Meeting = {
  meta: {
    subject: "Alinhamento",
    date: "2026-08-12",
    startTime: "09:00",
    targetMinutes: 30,
    location: "Sala 4",
    link: "https://meet.google.com/abc",
  },
  participants: [
    { id: "p1", name: "Ana Souza", email: "ana@x.com" },
    { id: "p2", name: "Bruno" },
  ],
  agenda: [
    { id: "a1", title: "Orçamento", owner: "Ana", minutes: 10, note: "Aprovado" },
    { id: "a2", title: "", owner: "", minutes: 20, note: "" },
  ],
  actions: [{ id: "x1", description: "Enviar resumo", owner: "Bruno", dueDate: "2026-09-01" }],
};

const render = (m: Meeting = meeting, locale = "pt-BR") =>
  renderMinutesDocument(m, { locale, strings });

describe("escapeHtml", () => {
  it("neutralises markup characters", () => {
    expect(escapeHtml('<b>&"x"</b>')).toBe("&lt;b&gt;&amp;&quot;x&quot;&lt;/b&gt;");
  });
});

describe("formatDate", () => {
  it("formats for pt-BR", () => {
    expect(formatDate("2026-08-12", "pt-BR")).toBe("12/08/2026");
  });

  it("formats for en-US", () => {
    expect(formatDate("2026-08-12", "en-US")).toBe("8/12/2026");
  });

  it("returns an empty string for a missing date", () => {
    expect(formatDate("", "pt-BR")).toBe("");
  });
});

describe("renderMinutesDocument", () => {
  it("titles the document with the subject", () => {
    expect(render()).toContain("Ata — Alinhamento");
  });

  it("lists participants by name", () => {
    const html = render();
    expect(html).toContain("Ana Souza");
    expect(html).toContain("Bruno");
  });

  it("emits a row per agenda item with its clock time and duration", () => {
    const html = render();
    expect(html).toContain("<td>09:00</td>");
    expect(html).toContain("Orçamento");
    expect(html).toContain("<td>09:10</td>");
  });

  it("falls back to a numbered label for untitled items", () => {
    expect(render()).toContain("Item 2");
  });

  it("totals the agenda minutes", () => {
    expect(render()).toContain("30 min");
  });

  it("includes location and link only when present", () => {
    expect(render()).toContain("Sala 4");
    const bare: Meeting = { ...meeting, meta: { ...meeting.meta, location: "", link: "" } };
    expect(render(bare)).not.toContain("Local:");
  });

  it("keeps a placeholder row when there are no actions", () => {
    const none: Meeting = { ...meeting, actions: [] };
    expect(render(none)).toContain("&nbsp;");
  });

  it("escapes user text so a title cannot inject markup", () => {
    const nasty: Meeting = {
      ...meeting,
      agenda: [{ id: "a1", title: "<script>alert(1)</script>", owner: "", minutes: 5, note: "" }],
    };
    const html = render(nasty);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("uses the locale for its headings and dates", () => {
    const english = renderMinutesDocument(meeting, {
      locale: "en-US",
      strings: { ...strings, agenda: "Agenda", minutesTitle: "Minutes" },
    });
    expect(english).toContain("Minutes — Alinhamento");
    expect(english).toContain("Agenda");
    expect(english).toContain("8/12/2026");
  });
});

describe("documentFileName", () => {
  it("slugifies the subject", () => {
    expect(documentFileName("Alinhamento de Sprint", "reuniao")).toBe(
      "ata-alinhamento-de-sprint.doc",
    );
  });

  it("strips accents and punctuation", () => {
    expect(documentFileName("Reunião: Orçamento!", "reuniao")).toBe("ata-reuniao-orcamento.doc");
  });

  it("falls back when the subject is empty", () => {
    expect(documentFileName("", "reuniao")).toBe("ata-reuniao.doc");
  });
});
