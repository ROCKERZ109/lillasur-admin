"use client";

import { useEffect, useState } from "react";
import { Edit, Eye, EyeOff, Plus, Save, Trash2, Upload, X } from "lucide-react";
import {
  deleteAnnouncement,
  saveAnnouncement,
  subscribeAnnouncements,
  uploadAnnouncementImage,
} from "@/lib/announcements";
import { isSafeAnnouncementUrl } from "@/lib/announcement-content";
import type { Announcement } from "@/types";

const emptyAnnouncement: Omit<Announcement, "id"> = {
  titleSv: "",
  title: "",
  messageSv: "",
  message: "",
  image: "",
  imageAltSv: "",
  imageAlt: "",
  linkUrl: "",
  linkLabelSv: "",
  linkLabel: "",
  published: false,
  sortOrder: 0,
  startsAt: "",
  endsAt: "",
  theme: "midnight",
  headingFont: "display",
  bodyFont: "body",
};

function localDateTime(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

export default function AnnouncementsPanel() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyAnnouncement });
  const [language, setLanguage] = useState<"sv" | "en">("sv");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeAnnouncements(
        (announcements) => {
          setItems(announcements);
          setLoading(false);
          setLoadError("");
        },
        () => {
          setLoading(false);
          setLoadError(
            "Could not load announcements. Check your connection and Firebase permissions.",
          );
        },
      ),
    [],
  );

  const update = (
    field: keyof typeof form,
    value: string | boolean | number,
  ) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSaved("");
  };

  const openEditor = (item?: Announcement) => {
    setEditing(item?.id || "new");
    setForm(
      item
        ? {
            ...item,
            startsAt: localDateTime(item.startsAt),
            endsAt: localDateTime(item.endsAt),
          }
        : {
            ...emptyAnnouncement,
            sortOrder: items.length
              ? Math.max(...items.map((entry) => entry.sortOrder)) + 1
              : 0,
          },
    );
    setError("");
    setSaved("");
    setLanguage("sv");
  };

  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    setSaved("");
    try {
      const image = await uploadAnnouncementImage(file);
      update("image", image);
      setSaved("Image uploaded.");
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Could not upload image.",
      );
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (uploading || saving) return;
    setSaving(true);
    setError("");
    try {
      const value = { ...emptyAnnouncement, ...form };
      for (const field of Object.keys(
        emptyAnnouncement,
      ) as (keyof typeof value)[]) {
        if (typeof value[field] === "string")
          Object.assign(value, { [field]: (value[field] as string).trim() });
      }
      value.startsAt = form.startsAt
        ? new Date(form.startsAt).toISOString()
        : "";
      value.endsAt = form.endsAt ? new Date(form.endsAt).toISOString() : "";
      await saveAnnouncement(
        value,
        editing === "new" ? undefined : editing || undefined,
      );
      setEditing(null);
      setSaved("Announcement saved.");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save announcement.",
      );
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (item: Announcement) => {
    setSaving(true);
    setError("");
    setSaved("");
    try {
      const { id, ...value } = item;
      await saveAnnouncement({ ...value, published: !item.published }, id);
      setSaved(
        item.published
          ? "Announcement unpublished."
          : "Announcement published.",
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not update announcement.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleteId) return;
    setSaving(true);
    setError("");
    try {
      await deleteAnnouncement(deleteId);
      setDeleteId(null);
      setSaved("Announcement deleted.");
    } catch {
      setError("Could not delete announcement. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const english = language === "en";
  const textFields = [
    { field: english ? "title" : "titleSv", label: "Title", limit: 120 },
    { field: english ? "message" : "messageSv", label: "Message", limit: 800 },
    {
      field: english ? "linkLabel" : "linkLabelSv",
      label: "Button label",
      limit: 60,
    },
    {
      field: english ? "imageAlt" : "imageAltSv",
      label: "Image description",
      limit: 160,
    },
  ] as const;
  const previewTheme = {
    midnight: {
      card: "border-amber-400/30 bg-neutral-950 text-amber-50",
      eyebrow: "text-amber-300",
      heading: "text-white",
      message: "text-amber-50/80",
      button: "bg-amber-100 text-neutral-950",
      imageFade:
        "bg-gradient-to-b from-neutral-950/45 via-neutral-950/70 to-neutral-950 md:bg-gradient-to-r md:from-transparent md:via-neutral-950/10 md:to-neutral-950",
    },
    flour: {
      card: "border-[#c9b99a] bg-[#eee6d5] text-[#26302c]",
      eyebrow: "text-[#68764e]",
      heading: "text-[#222823]",
      message: "text-[#39423a]/80",
      button: "bg-[#34483c] text-white",
      imageFade:
        "bg-gradient-to-b from-[#202a21]/55 via-[#202a21]/70 to-[#202a21]/80 md:bg-gradient-to-r md:from-transparent md:via-[#eee6d5]/10 md:to-[#eee6d5]",
    },
    olive: {
      card: "border-[#73806b] bg-[#344137] text-[#f4eedf]",
      eyebrow: "text-[#d7bd81]",
      heading: "text-[#fff9eb]",
      message: "text-[#f4eedf]/80",
      button: "bg-[#d7bd81] text-[#29332c]",
      imageFade:
        "bg-gradient-to-b from-[#172019]/50 via-[#172019]/68 to-[#172019]/80 md:bg-gradient-to-r md:from-transparent md:via-[#344137]/10 md:to-[#344137]",
    },
  }[form.theme || "midnight"];
  const headingFontClass =
    form.headingFont === "body" ? "font-body" : "font-display";
  const bodyFontClass =
    form.bodyFont === "display" ? "font-display" : "font-body";

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-crust-900">Announcements</h2>
        {!editing && (
          <button
            type="button"
            className="btn-primary gap-2"
            disabled={loading || !!loadError || saving}
            onClick={() => openEditor()}
          >
            <Plus className="h-4 w-4" />
            New announcement
          </button>
        )}
      </div>
      {loadError && (
        <p role="alert" className="text-sm text-red-700">
          {loadError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-green-700">
          {saved}
        </p>
      )}
      {loading && (
        <p role="status" className="text-sm text-crust-600">
          Loading announcements...
        </p>
      )}
      {!loading && !loadError && !items.length && !editing && (
        <p className="text-crust-600">No announcements yet.</p>
      )}

      {editing ? (
        <form onSubmit={submit}>
          {uploading && (
            <p role="status" className="mb-4 text-sm text-crust-600">
              Uploading image...
            </p>
          )}
          <fieldset
            disabled={saving || uploading}
            aria-busy={saving || uploading}
            className="space-y-6 min-w-0"
          >
            <div className="flex justify-between items-center gap-3">
              <div
                role="tablist"
                aria-label="Announcement language"
                className="flex border-b border-flour-300"
              >
                {(["sv", "en"] as const).map((locale) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={language === locale}
                    key={locale}
                    className={`px-4 py-2 text-sm border-b-2 ${language === locale ? "border-crust-800 text-crust-900" : "border-transparent text-crust-500"}`}
                    onClick={() => setLanguage(locale)}
                  >
                    {locale === "sv" ? "Swedish" : "English"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                title="Close editor"
                aria-label="Close editor"
                className="p-2"
                onClick={() => setEditing(null)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {textFields.map(({ field, label, limit }) => (
                <label
                  key={field}
                  className={`block text-sm font-medium ${label === "Message" ? "md:col-span-2" : ""}`}
                >
                  {label} {english ? "(English)" : "(Swedish)"}
                  {label === "Message" ? (
                    <textarea
                      className="input-field mt-2 min-h-32"
                      value={form[field]}
                      maxLength={limit}
                      required={!english}
                      onChange={(event) => update(field, event.target.value)}
                    />
                  ) : (
                    <input
                      className="input-field mt-2"
                      value={form[field]}
                      maxLength={limit}
                      required={
                        !english &&
                        (label === "Title" ||
                          (label === "Button label" && !!form.linkUrl) ||
                          (label === "Image description" && !!form.image))
                      }
                      onChange={(event) => update(field, event.target.value)}
                    />
                  )}
                </label>
              ))}
              <label className="min-w-0 text-sm font-medium md:col-span-2">
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4" />
                  Upload image
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="mt-2 block w-full min-w-0 text-sm file:mr-3 file:rounded-md file:border file:border-crust-300 file:bg-white file:px-4 file:py-2 file:text-crust-800 disabled:opacity-50"
                  onChange={uploadImage}
                />
              </label>
              <fieldset className="text-sm font-medium md:col-span-2">
                <legend className="mb-2">Color palette</legend>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      {
                        id: "midnight",
                        label: "Midnight",
                        swatches: ["#10100e", "#e4b85e"],
                      },
                      {
                        id: "flour",
                        label: "Flour",
                        swatches: ["#eee6d5", "#68764e"],
                      },
                      {
                        id: "olive",
                        label: "Olive",
                        swatches: ["#344137", "#d7bd81"],
                      },
                    ] as const
                  ).map((palette) => (
                    <button
                      key={palette.id}
                      type="button"
                      aria-label={`${palette.label} palette`}
                      aria-pressed={(form.theme || "midnight") === palette.id}
                      onClick={() => update("theme", palette.id)}
                      className={`flex items-center gap-2 rounded-md border px-3 py-2 ${
                        (form.theme || "midnight") === palette.id
                          ? "border-crust-900 ring-2 ring-crust-400"
                          : "border-flour-300"
                      }`}
                    >
                      <span className="flex gap-1" aria-hidden="true">
                        {palette.swatches.map((color) => (
                          <span
                            key={color}
                            className="h-5 w-5 rounded-full border border-black/10"
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </span>
                      {palette.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="text-sm font-medium">
                Heading typeface
                <select
                  aria-label="Heading typeface"
                  className="input-field mt-2"
                  value={form.headingFont || "display"}
                  onChange={(event) =>
                    update(
                      "headingFont",
                      event.target.value as "display" | "body",
                    )
                  }
                >
                  <option value="display">Editorial display</option>
                  <option value="body">Clean sans serif</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                Body typeface
                <select
                  aria-label="Body typeface"
                  className="input-field mt-2"
                  value={form.bodyFont || "body"}
                  onChange={(event) =>
                    update("bodyFont", event.target.value as "display" | "body")
                  }
                >
                  <option value="body">Clean sans serif</option>
                  <option value="display">Editorial display</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                Image URL (optional)
                <input
                  className="input-field mt-2"
                  value={form.image}
                  maxLength={2048}
                  onChange={(event) => update("image", event.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                Button URL
                <input
                  className="input-field mt-2"
                  value={form.linkUrl}
                  maxLength={2048}
                  onChange={(event) => update("linkUrl", event.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                Start ({Intl.DateTimeFormat().resolvedOptions().timeZone})
                <input
                  type="datetime-local"
                  className="input-field mt-2"
                  value={form.startsAt}
                  onChange={(event) => update("startsAt", event.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                End ({Intl.DateTimeFormat().resolvedOptions().timeZone})
                <input
                  type="datetime-local"
                  className="input-field mt-2"
                  value={form.endsAt}
                  onChange={(event) => update("endsAt", event.target.value)}
                />
              </label>
              <label className="text-sm font-medium">
                Display order
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  className="input-field mt-2"
                  value={form.sortOrder}
                  onChange={(event) =>
                    update("sortOrder", event.target.valueAsNumber)
                  }
                />
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(event) =>
                    update("published", event.target.checked)
                  }
                />
                Published
              </label>
            </div>
            <div className="border-t border-flour-200 pt-5">
              <h3 className="text-sm font-semibold mb-3">Preview</h3>
              <div
                className={`relative isolate grid min-h-[30rem] min-w-0 overflow-hidden rounded-3xl border ${previewTheme.card} ${form.image ? "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : ""}`}
              >
                {form.image && isSafeAnnouncementUrl(form.image) && (
                  <div className="absolute inset-0 overflow-hidden md:inset-y-0 md:left-0 md:right-auto md:h-full md:w-[65%]">
                    <img
                      src={form.image}
                      alt={
                        (english ? form.imageAlt : form.imageAltSv) ||
                        form.imageAltSv
                      }
                      className="h-full w-full object-cover"
                    />
                    <div
                      className={`absolute inset-0 ${previewTheme.imageFade}`}
                    />
                  </div>
                )}
                <div
                  className={`relative z-10 min-w-0 break-words px-6 py-10 ${form.image ? "md:col-start-2 md:flex md:flex-col md:justify-center md:py-10" : ""}`}
                >
                  <p
                    className={`mb-3 text-xs font-semibold uppercase tracking-[0.16em] max-md:text-amber-300 ${previewTheme.eyebrow}`}
                  >
                    {english ? "Bakery news" : "Nytt från bageriet"}
                  </p>
                  <h4
                    className={`${headingFontClass} break-words text-3xl font-semibold leading-tight max-md:text-white ${previewTheme.heading}`}
                  >
                    {(english ? form.title : form.titleSv) ||
                      form.titleSv ||
                      "Announcement heading"}
                  </h4>
                  <p
                    className={`${bodyFontClass} mt-4 whitespace-pre-line break-words text-base leading-relaxed max-md:text-white/90 ${previewTheme.message}`}
                  >
                    {(english ? form.message : form.messageSv) ||
                      form.messageSv ||
                      "Announcement body copy appears here."}
                  </p>
                  {form.linkUrl && (
                    <span
                      className={`mt-5 inline-flex w-fit items-center rounded-sm px-4 py-2 text-sm font-semibold ${previewTheme.button}`}
                    >
                      {(english ? form.linkLabel : form.linkLabelSv) ||
                        form.linkLabelSv ||
                        "Read more"}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary gap-2">
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save announcement"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <ul className="divide-y divide-flour-200">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 py-4"
            >
              <div className="min-w-0 flex-1 break-words">
                <h3 className="font-semibold">{item.titleSv}</h3>
                <p className="text-sm text-crust-500">
                  {!item.published
                    ? "Draft"
                    : item.startsAt && Date.parse(item.startsAt) > Date.now()
                      ? "Scheduled"
                      : item.endsAt && Date.parse(item.endsAt) <= Date.now()
                        ? "Expired"
                        : "Published"}{" "}
                  · Order {item.sortOrder}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  title="Edit announcement"
                  aria-label={`Edit ${item.titleSv}`}
                  className="p-2 hover:bg-flour-200 rounded"
                  onClick={() => openEditor(item)}
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={saving}
                  title={item.published ? "Unpublish" : "Publish"}
                  aria-label={`${item.published ? "Unpublish" : "Publish"} ${item.titleSv}`}
                  className="p-2 hover:bg-flour-200 rounded"
                  onClick={() => togglePublished(item)}
                >
                  {item.published ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  title="Delete announcement"
                  aria-label={`Delete ${item.titleSv}`}
                  className="p-2 text-red-700 hover:bg-red-50 rounded"
                  onClick={() => setDeleteId(item.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {deleteId && (
        <div
          role="alertdialog"
          aria-label="Delete announcement"
          className="border border-red-200 rounded-lg p-4"
        >
          <p className="text-sm mb-3">Delete this announcement permanently?</p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={saving}
              className="btn-primary gap-2"
              onClick={remove}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
            <button
              type="button"
              disabled={saving}
              className="btn-secondary"
              onClick={() => setDeleteId(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
