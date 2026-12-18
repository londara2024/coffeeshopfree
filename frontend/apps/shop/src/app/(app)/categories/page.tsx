"use client";

import { useRef, useState, type FormEvent } from "react";
import { cn, ErrorBanner, Icon, Spinner, type ShopCategory } from "@mb/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ButtonSpinner, FieldError } from "@/components/fields";
import { EmptyState, ErrorState } from "@/components/states";
import { useShop } from "@/lib/shop-context";
import { btnPrimary, card, pageTitle } from "@/lib/ui";
import { useLoad } from "@/lib/useLoad";
import { errorMessage, fieldErrors } from "@/lib/validation";

const iconBtn =
  "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-state-change ease-state-change disabled:opacity-40 disabled:pointer-events-none";

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function CategoriesPage() {
  const { api } = useShop();
  const { data, setData, error, loading, reload } = useLoad(() => api<ShopCategory[]>("/shop/categories"), [api]);

  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [toDelete, setToDelete] = useState<ShopCategory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [orderError, setOrderError] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const dragStartOrder = useRef<ShopCategory[] | null>(null);
  const [liveMsg, setLiveMsg] = useState("");

  const list = data ?? [];

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) {
      setAddError("សូមបញ្ចូលឈ្មោះប្រភេទ");
      return;
    }
    if (list.some((c) => c.name === name)) {
      setAddError("ប្រភេទនេះមានរួចហើយ");
      return;
    }
    setAdding(true);
    setAddError(null);
    try {
      const created = await api<ShopCategory>("/shop/categories", { method: "POST", body: { name } });
      setData((d) => [...(d ?? []), { ...created, productCount: created.productCount ?? 0 }]);
      setNewName("");
    } catch (err) {
      setAddError(fieldErrors(err).name ?? errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  function startEdit(c: ShopCategory) {
    setEditingId(c.id);
    setEditName(c.name);
    setEditError(null);
  }

  async function saveEdit(c: ShopCategory) {
    const name = editName.trim();
    if (!name) {
      setEditError("សូមបញ្ចូលឈ្មោះប្រភេទ");
      return;
    }
    if (name === c.name) {
      setEditingId(null);
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await api<ShopCategory>(`/shop/categories/${c.id}`, { method: "PUT", body: { name } });
      setData((d) => d?.map((x) => (x.id === c.id ? { ...x, name: updated.name ?? name } : x)) ?? d);
      setEditingId(null);
    } catch (err) {
      setEditError(fieldErrors(err).name ?? errorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api<void>(`/shop/categories/${toDelete.id}`, { method: "DELETE" });
      setData((d) => d?.filter((x) => x.id !== toDelete.id) ?? d);
      setToDelete(null);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  async function persistOrder(next: ShopCategory[], previous: ShopCategory[]) {
    if (next.map((c) => c.id).join() === previous.map((c) => c.id).join()) return;
    setSavingOrder(true);
    setOrderError(null);
    try {
      await api<void>("/shop/categories/order", { method: "PUT", body: { ids: next.map((c) => c.id) } });
    } catch (err) {
      setData(previous);
      setOrderError(errorMessage(err));
    } finally {
      setSavingOrder(false);
    }
  }

  function moveBy(index: number, delta: number) {
    const to = index + delta;
    if (to < 0 || to >= list.length) return;
    const next = move(list, index, to);
    setData(next);
    setLiveMsg(`${list[index].name} ត្រូវបានផ្លាស់ទីទៅលំដាប់ទី ${to + 1}`);
    void persistOrder(next, list);
  }

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-4">
        <h1 className={pageTitle}>ប្រភេទផលិតផល</h1>
        <form onSubmit={onAdd} noValidate className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3">
            <input
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setAddError(null);
              }}
              aria-label="ឈ្មោះប្រភេទថ្មី"
              placeholder="ឈ្មោះប្រភេទថ្មី"
              maxLength={60}
              className={cn(
                "min-w-0 flex-1 rounded-full bg-light-surface-container-lowest px-4 py-2.5 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant focus:border-light-primary",
                addError ? "border-2 border-light-error" : "border border-light-outline-variant",
              )}
            />
            <button type="submit" disabled={adding} className={cn(btnPrimary, "shrink-0 py-2.5")}>
              {adding && <ButtonSpinner />}+ បន្ថែម
            </button>
          </div>
          <FieldError>{addError}</FieldError>
        </form>
      </header>

      {orderError && <ErrorBanner>{orderError}</ErrorBanner>}
      <p className="sr-only" aria-live="polite">
        {liveMsg}
      </p>

      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : list.length === 0 ? (
        <div className={card}>
          <EmptyState icon="category" title="មិនទាន់មានប្រភេទទេ">
            <p className="font-body text-body-md text-light-on-surface-variant">បន្ថែមប្រភេទដូចជា កាហ្វេ តែ ឬនំ</p>
          </EmptyState>
        </div>
      ) : (
        <>
          <section aria-label="បញ្ជីប្រភេទផលិតផល" className={cn(card, "overflow-hidden", savingOrder && "opacity-80")}>
            <ul className="divide-y divide-light-outline-variant/40">
              {list.map((c, i) => {
                const editing = editingId === c.id;
                return (
                  <li
                    key={c.id}
                    draggable={!editing && editingId === null}
                    onDragStart={(e) => {
                      setDragIndex(i);
                      dragStartOrder.current = list;
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(c.id));
                    }}
                    onDragOver={(e) => {
                      if (dragIndex === null) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragIndex !== i) {
                        setData(move(list, dragIndex, i));
                        setDragIndex(i);
                      }
                    }}
                    onDrop={(e) => e.preventDefault()}
                    onDragEnd={() => {
                      const before = dragStartOrder.current;
                      setDragIndex(null);
                      dragStartOrder.current = null;
                      if (before) void persistOrder(list, before);
                    }}
                    className={cn(
                      "flex items-center justify-between gap-2 px-3 py-3.5 transition-colors duration-state-change ease-state-change sm:gap-4 sm:px-4",
                      dragIndex === i ? "bg-light-secondary-container/60" : "hover:bg-light-surface-container-low/60",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                      <Icon
                        name="drag_indicator"
                        className={cn(
                          "hidden shrink-0 text-[20px] text-light-on-surface-variant sm:inline-block",
                          !editing && "cursor-grab active:cursor-grabbing",
                        )}
                      />
                      {editing ? (
                        <form
                          className="flex min-w-0 flex-1 flex-col gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void saveEdit(c);
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              autoFocus
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}
                              aria-label="ឈ្មោះប្រភេទ"
                              maxLength={60}
                              className="min-w-0 flex-1 rounded-lg border border-light-primary bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface outline-none"
                            />
                            <button
                              type="submit"
                              disabled={savingEdit}
                              aria-label="រក្សាទុក"
                              className={cn(iconBtn, "bg-light-primary text-light-on-primary hover:bg-light-primary-container")}
                            >
                              {savingEdit ? <ButtonSpinner /> : <Icon name="check" className="text-[18px]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="បោះបង់"
                              className={cn(iconBtn, "bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high")}
                            >
                              <Icon name="close" className="text-[18px]" />
                            </button>
                          </div>
                          <FieldError>{editError}</FieldError>
                        </form>
                      ) : (
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <span className="truncate font-title text-title-md text-light-on-surface">{c.name}</span>
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {c.productCount} ផលិតផល
                          </span>
                        </div>
                      )}
                    </div>
                    {!editing && (
                      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => moveBy(i, -1)}
                          disabled={i === 0 || savingOrder}
                          aria-label={`ផ្លាស់ ${c.name} ឡើងលើ`}
                          className={cn(iconBtn, "text-light-on-surface-variant hover:bg-light-surface-container")}
                        >
                          <Icon name="arrow_upward" className="text-[18px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveBy(i, 1)}
                          disabled={i === list.length - 1 || savingOrder}
                          aria-label={`ផ្លាស់ ${c.name} ចុះក្រោម`}
                          className={cn(iconBtn, "text-light-on-surface-variant hover:bg-light-surface-container")}
                        >
                          <Icon name="arrow_downward" className="text-[18px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          aria-label={`កែប្រែ ${c.name}`}
                          className={cn(iconBtn, "bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high")}
                        >
                          <Icon name="edit" className="text-[18px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(c)}
                          aria-label={`លុប ${c.name}`}
                          className={cn(iconBtn, "bg-light-error-container/50 text-light-error hover:bg-light-error-container")}
                        >
                          <Icon name="delete" className="text-[18px]" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
            <Icon name="drag_indicator" className="text-[16px]" />
            <span>អូសដើម្បីប្តូរលំដាប់នៅលើម៉ឺនុយ ឬប្រើប៊ូតុងព្រួញ</span>
            {savingOrder && <ButtonSpinner />}
          </p>
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="លុបប្រភេទនេះ?"
        description={
          toDelete && toDelete.productCount > 0
            ? `ផលិតផល ${toDelete.productCount} ក្នុងប្រភេទ "${toDelete.name}" នឹងក្លាយជាគ្មានប្រភេទ។`
            : "សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ"
        }
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          setToDelete(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
