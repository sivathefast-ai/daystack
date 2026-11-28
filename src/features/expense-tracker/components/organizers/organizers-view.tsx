"use client";

import {
  FolderPlus,
  MapPin,
  Pencil,
  Plus,
  Tag,
  Tags,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, EmptyState, Input, Modal, Select, Tabs } from "@/components/ui";
import type { BadgeColor } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import {
  addCategory,
  addLabelTag,
  addPersonEntity,
  addPlaceEntity,
  addSubCategoryItem,
  deleteCategoryItem,
  deleteLabelTag,
  deletePersonEntity,
  deletePlaceEntity,
  deleteSubCategoryItem,
  updateCategoryItem,
  updatePersonEntity,
  updatePlaceEntity,
} from "../../storage/store";
import {
  COLOR_OPTIONS,
  type FinanceCategory,
  type FinanceIconName,
  type FinanceProfileData,
  type PersonEntity,
  type PlaceEntity,
} from "../../types/finance";
import { formatMoney } from "../../utils/finance";
import { computeOrganizerStats } from "../../utils/planning";
import { FinanceIcon } from "../icons";

type OrganizerTab = "categories" | "labels" | "people" | "places";

const CATEGORY_ICONS: FinanceIconName[] = [
  "tag",
  "utensils",
  "coffee",
  "car",
  "plane",
  "home",
  "shopping-bag",
  "heart-pulse",
  "dumbbell",
  "film",
  "music",
  "repeat",
  "smartphone",
  "briefcase",
  "graduation-cap",
  "gift",
  "paw-print",
  "sparkles",
  "dollar-sign",
  "trending-up",
];

interface OrganizersViewProps {
  data: FinanceProfileData;
}

function EditCategoryModalForm({
  category,
  onClose,
}: {
  category: FinanceCategory;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(category.label);
  const [badgeColor, setBadgeColor] = useState<BadgeColor>(category.badgeColor);
  const [icon, setIcon] = useState<FinanceIconName>(category.icon);
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const res = updateCategoryItem(category.id, { label, badgeColor, icon });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[var(--spacing-xl)]">
      <Input
        label="Category Name"
        value={label}
        onChange={(e) => {
          setLabel(e.target.value);
          if (error) setError(undefined);
        }}
        destructive={Boolean(error)}
        hint={error}
        iconLeading={<FinanceIcon name={icon} className="h-4 w-4" />}
        autoFocus
      />

      <div className="flex flex-col gap-[var(--spacing-sm)]">
        <span className="type-text-sm-medium text-[var(--text-secondary)]">
          Icon
        </span>
        <div className="flex flex-wrap gap-[var(--spacing-xs)]">
          {CATEGORY_ICONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setIcon(item)}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
                icon === item
                  ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)] text-[var(--fg-brand-primary)]"
                  : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
              )}
            >
              <FinanceIcon name={item} className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-[var(--spacing-sm)]">
        <span className="type-text-sm-medium text-[var(--text-secondary)]">
          Color
        </span>
        <div className="flex flex-wrap gap-[var(--spacing-xs)]">
          {COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.color}
              type="button"
              onClick={() => setBadgeColor(opt.color)}
              aria-label={`Color ${opt.label}`}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-[var(--radius-full)] border cursor-pointer",
                badgeColor === opt.color
                  ? "border-[var(--border-brand-solid)] ring-2 ring-[var(--border-brand)]"
                  : "border-[var(--border-secondary)]"
              )}
              style={{ backgroundColor: "var(--bg-primary)" }}
            >
              <span
                className="h-4 w-4 rounded-[var(--radius-full)]"
                style={{ backgroundColor: opt.barColorVar }}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-[var(--spacing-lg)] border-t border-[var(--border-secondary)] pt-[var(--spacing-xl)]">
        <Button hierarchy="secondary-gray" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" hierarchy="primary">
          Save Category
        </Button>
      </div>
    </form>
  );
}

export function OrganizersView({ data }: OrganizersViewProps) {
  const { currency, privacyMode } = data.preferences;
  const [tab, setTab] = useState<OrganizerTab>("categories");

  // Category state
  const [catFilterKind, setCatFilterKind] = useState<"expense" | "income">(
    "expense"
  );
  const [newCatName, setNewCatName] = useState("");
  const [newCatKind, setNewCatKind] = useState<"expense" | "income">("expense");
  const [newCatColor, setNewCatColor] = useState<BadgeColor>("brand");
  const [newCatIcon, setNewCatIcon] = useState<FinanceIconName>("tag");
  const [catError, setCatError] = useState<string | undefined>();
  const [editingCat, setEditingCat] = useState<FinanceCategory | null>(null);
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});

  // Label state
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState<BadgeColor>("brand");
  const [labelError, setLabelError] = useState<string | undefined>();

  // People state
  const [personName, setPersonName] = useState("");
  const [personEmail, setPersonEmail] = useState("");
  const [personNotes, setPersonNotes] = useState("");
  const [personError, setPersonError] = useState<string | undefined>();
  const [editingPerson, setEditingPerson] = useState<PersonEntity | null>(null);

  // Place state
  const [placeName, setPlaceName] = useState("");
  const [placeAddress, setPlaceAddress] = useState("");
  const [placeError, setPlaceError] = useState<string | undefined>();
  const [editingPlace, setEditingPlace] = useState<PlaceEntity | null>(null);

  const stats = useMemo(() => computeOrganizerStats(data), [data]);

  const filteredCategories = useMemo(
    () => data.categories.filter((c) => c.kind === catFilterKind),
    [data.categories, catFilterKind]
  );

  const handleAddCategory = (event: FormEvent) => {
    event.preventDefault();
    const res = addCategory({
      label: newCatName,
      kind: newCatKind,
      badgeColor: newCatColor,
      icon: newCatIcon,
    });
    if (!res.ok) {
      setCatError(res.error);
      return;
    }
    setNewCatName("");
    setCatError(undefined);
    setCatFilterKind(newCatKind);
  };

  const handleAddSubCategory = (catId: string) => {
    const val = subInputs[catId] ?? "";
    const res = addSubCategoryItem(catId, val);
    if (!res.ok) return;
    setSubInputs((prev) => ({ ...prev, [catId]: "" }));
  };

  const handleAddLabel = (event: FormEvent) => {
    event.preventDefault();
    const res = addLabelTag(newLabelName, newLabelColor);
    if (!res.ok) {
      setLabelError(res.error);
      return;
    }
    setNewLabelName("");
    setLabelError(undefined);
  };

  const handleSavePerson = (event: FormEvent) => {
    event.preventDefault();
    if (editingPerson) {
      if (!personName.trim()) {
        setPersonError("Person name is required.");
        return;
      }
      updatePersonEntity(editingPerson.id, {
        name: personName,
        email: personEmail,
        notes: personNotes,
      });
      setEditingPerson(null);
      setPersonName("");
      setPersonEmail("");
      setPersonNotes("");
      setPersonError(undefined);
      return;
    }
    const res = addPersonEntity({
      name: personName,
      email: personEmail,
      notes: personNotes,
    });
    if (!res.ok) {
      setPersonError(res.error);
      return;
    }
    setPersonName("");
    setPersonEmail("");
    setPersonNotes("");
    setPersonError(undefined);
  };

  const handleSavePlace = (event: FormEvent) => {
    event.preventDefault();
    if (editingPlace) {
      if (!placeName.trim()) {
        setPlaceError("Place name is required.");
        return;
      }
      updatePlaceEntity(editingPlace.id, {
        name: placeName,
        address: placeAddress,
      });
      setEditingPlace(null);
      setPlaceName("");
      setPlaceAddress("");
      setPlaceError(undefined);
      return;
    }
    const res = addPlaceEntity({
      name: placeName,
      address: placeAddress,
    });
    if (!res.ok) {
      setPlaceError(res.error);
      return;
    }
    setPlaceName("");
    setPlaceAddress("");
    setPlaceError(undefined);
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-3xl)]">
      <Tabs
        value={tab}
        onChange={setTab}
        ariaLabel="Organizer sections"
        items={[
          {
            id: "categories",
            label: "Categories & Sub-categories",
            icon: <Tags className="h-4 w-4" aria-hidden="true" />,
            badge: data.categories.length,
          },
          {
            id: "labels",
            label: "Labels",
            icon: <Tag className="h-4 w-4" aria-hidden="true" />,
            badge: data.labels.length,
          },
          {
            id: "people",
            label: "People",
            icon: <Users className="h-4 w-4" aria-hidden="true" />,
            badge: data.people.length,
          },
          {
            id: "places",
            label: "Places",
            icon: <MapPin className="h-4 w-4" aria-hidden="true" />,
            badge: data.places.length,
          },
        ]}
      />

      {tab === "categories" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          {/* Add Category Form */}
          <form
            onSubmit={handleAddCategory}
            className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-md)]">
              <div>
                <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                  Create Category
                </h2>
                <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                  Add custom income or expense categories with selectable icons and colors.
                </p>
              </div>
              <Badge
                size="sm"
                color={newCatColor}
                iconLeading={<FinanceIcon name={newCatIcon} className="h-3.5 w-3.5" />}
              >
                {newCatName.trim() || "Preview"}
              </Badge>
            </div>

            <div className="grid gap-[var(--spacing-xl)] md:grid-cols-12 md:items-end">
              <div className="md:col-span-5">
                <Input
                  label="Category Name"
                  placeholder="e.g., Travel, Freelance, Pets"
                  value={newCatName}
                  onChange={(e) => {
                    setNewCatName(e.target.value);
                    if (catError) setCatError(undefined);
                  }}
                  destructive={Boolean(catError)}
                  hint={catError}
                  iconLeading={<FinanceIcon name={newCatIcon} className="h-4 w-4" />}
                />
              </div>

              <div className="md:col-span-3">
                <Select
                  label="Category Kind"
                  value={newCatKind}
                  onChange={(e) =>
                    setNewCatKind(e.target.value as "expense" | "income")
                  }
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </Select>
              </div>

              <div className="flex justify-end md:col-span-4">
                <Button
                  type="submit"
                  size="lg"
                  hierarchy="primary"
                  iconLeading={<FolderPlus className="h-4 w-4" aria-hidden="true" />}
                >
                  Add Category
                </Button>
              </div>
            </div>

            <div className="grid gap-[var(--spacing-xl)] md:grid-cols-2">
              <div className="flex flex-col gap-[var(--spacing-xs)]">
                <span className="type-text-xs-medium text-[var(--text-secondary)]">
                  Icon
                </span>
                <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                  {CATEGORY_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setNewCatIcon(icon)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
                        newCatIcon === icon
                          ? "border-[var(--border-brand-solid)] bg-[var(--bg-brand-primary)] text-[var(--fg-brand-primary)]"
                          : "border-[var(--border-secondary)] bg-[var(--bg-primary)] text-[var(--fg-secondary)]"
                      )}
                    >
                      <FinanceIcon name={icon} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-[var(--spacing-xs)]">
                <span className="type-text-xs-medium text-[var(--text-secondary)]">
                  Badge Color
                </span>
                <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                  {COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.color}
                      type="button"
                      onClick={() => setNewCatColor(opt.color)}
                      aria-label={`Color ${opt.label}`}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-[var(--radius-full)] border cursor-pointer",
                        newCatColor === opt.color
                          ? "border-[var(--border-brand-solid)] ring-2 ring-[var(--border-brand)]"
                          : "border-[var(--border-secondary)]"
                      )}
                      style={{ backgroundColor: "var(--bg-primary)" }}
                    >
                      <span
                        className="h-4 w-4 rounded-[var(--radius-full)]"
                        style={{ backgroundColor: opt.barColorVar }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </form>

          {/* Filter Kind & Category Cards */}
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-lg)]">
            <div className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-xs)]">
              {(["expense", "income"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setCatFilterKind(kind)}
                  className={cn(
                    "rounded-[var(--radius-sm)] px-[var(--spacing-xl)] py-[var(--spacing-xs)] type-text-sm-semibold capitalize cursor-pointer",
                    catFilterKind === kind
                      ? "bg-[var(--bg-brand-primary)] text-[var(--text-brand-secondary)]"
                      : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                  )}
                >
                  {kind} Categories (
                  {data.categories.filter((c) => c.kind === kind).length})
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-[var(--spacing-2xl)] md:grid-cols-2">
            {filteredCategories.map((cat) => {
              const txCount = stats.categoryCounts[cat.id] ?? 0;
              const isFallback = cat.id === "other" || cat.id === "other-income";
              return (
                <div
                  key={cat.id}
                  className="flex flex-col justify-between gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                >
                  <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                    <div className="flex flex-col gap-[var(--spacing-xs)]">
                      <Badge
                        size="md"
                        color={cat.badgeColor}
                        iconLeading={<FinanceIcon name={cat.icon} className="h-3.5 w-3.5" />}
                      >
                        {cat.label}
                      </Badge>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {txCount} transaction(s)
                        {isFallback ? " · Protected fallback" : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-[var(--spacing-xs)]">
                      <Button
                        size="sm"
                        hierarchy="tertiary-gray"
                        onClick={() => setEditingCat(cat)}
                        aria-label={`Edit ${cat.label}`}
                        className="px-[var(--spacing-md)]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      {!isFallback && (
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          destructive
                          onClick={() => deleteCategoryItem(cat.id)}
                          aria-label={`Delete ${cat.label}`}
                          className="px-[var(--spacing-md)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Sub-categories */}
                  <div className="flex flex-col gap-[var(--spacing-md)] border-t border-[var(--border-secondary)] pt-[var(--spacing-lg)]">
                    <span className="type-text-xs-semibold text-[var(--text-secondary)]">
                      Sub-categories ({cat.subCategories.length})
                    </span>
                    {cat.subCategories.length > 0 && (
                      <div className="flex flex-wrap gap-[var(--spacing-xs)]">
                        {cat.subCategories.map((sub) => (
                          <span
                            key={sub.id}
                            className="inline-flex items-center gap-[var(--spacing-xs)] rounded-[var(--radius-full)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] px-[var(--spacing-md)] py-[var(--spacing-xxs)] type-text-xs-medium text-[var(--text-secondary)]"
                          >
                            {sub.name}
                            <button
                              type="button"
                              onClick={() => deleteSubCategoryItem(cat.id, sub.id)}
                              aria-label={`Delete sub-category ${sub.name}`}
                              className="text-[var(--fg-quinary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-[var(--spacing-md)]">
                      <Input
                        placeholder="Add sub-category..."
                        inputSize="sm"
                        value={subInputs[cat.id] ?? ""}
                        onChange={(e) =>
                          setSubInputs((prev) => ({
                            ...prev,
                            [cat.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSubCategory(cat.id);
                          }
                        }}
                        className="flex-1"
                      />
                      <Button
                        size="sm"
                        hierarchy="secondary-gray"
                        onClick={() => handleAddSubCategory(cat.id)}
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "labels" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <form
            onSubmit={handleAddLabel}
            className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
          >
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                Labels (Multi-Tags)
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Tag transactions with multiple labels such as tax-deductible or work-trip.
              </p>
            </div>

            <div className="grid gap-[var(--spacing-xl)] md:grid-cols-12 md:items-end">
              <div className="md:col-span-5">
                <Input
                  label="Label Name"
                  placeholder="e.g., tax-deductible, reimbursable"
                  value={newLabelName}
                  onChange={(e) => {
                    setNewLabelName(e.target.value);
                    if (labelError) setLabelError(undefined);
                  }}
                  destructive={Boolean(labelError)}
                  hint={labelError}
                  iconLeading={<Tag className="h-4 w-4" aria-hidden="true" />}
                />
              </div>

              <div className="flex flex-wrap gap-[var(--spacing-xs)] md:col-span-5">
                {COLOR_OPTIONS.slice(0, 8).map((opt) => (
                  <button
                    key={opt.color}
                    type="button"
                    onClick={() => setNewLabelColor(opt.color)}
                    aria-label={`Label color ${opt.label}`}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-[var(--radius-full)] border cursor-pointer",
                      newLabelColor === opt.color
                        ? "border-[var(--border-brand-solid)] ring-2 ring-[var(--border-brand)]"
                        : "border-[var(--border-secondary)]"
                    )}
                    style={{ backgroundColor: "var(--bg-primary)" }}
                  >
                    <span
                      className="h-4 w-4 rounded-[var(--radius-full)]"
                      style={{ backgroundColor: opt.barColorVar }}
                    />
                  </button>
                ))}
              </div>

              <div className="flex justify-end md:col-span-2">
                <Button type="submit" size="lg" hierarchy="primary">
                  Add Label
                </Button>
              </div>
            </div>
          </form>

          {data.labels.length === 0 ? (
            <EmptyState
              icon={<Tag className="h-6 w-6" aria-hidden="true" />}
              title="No labels yet"
              description="Create labels above to tag and group transactions across categories."
            />
          ) : (
            <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-2 lg:grid-cols-3">
              {data.labels.map((lbl) => {
                const st = stats.labelStats[lbl.id] ?? {
                  count: 0,
                  expenseTotal: 0,
                  incomeTotal: 0,
                };
                return (
                  <div
                    key={lbl.id}
                    className="flex items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex flex-col gap-[var(--spacing-xs)]">
                      <Badge size="md" color={lbl.color} dot>
                        #{lbl.name}
                      </Badge>
                      <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                        {st.count} tagged · Spent{" "}
                        {formatMoney(st.expenseTotal, currency, privacyMode)}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      hierarchy="tertiary-gray"
                      destructive
                      onClick={() => deleteLabelTag(lbl.id)}
                      aria-label={`Delete label ${lbl.name}`}
                      className="px-[var(--spacing-md)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "people" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <form
            onSubmit={handleSavePerson}
            className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
          >
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                {editingPerson ? `Edit ${editingPerson.name}` : "Add Person"}
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Link people to transactions to track spending or payments per person.
              </p>
            </div>
            <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-3">
              <Input
                label="Name"
                placeholder="e.g., Alex Rivera"
                value={personName}
                onChange={(e) => {
                  setPersonName(e.target.value);
                  if (personError) setPersonError(undefined);
                }}
                destructive={Boolean(personError)}
                hint={personError}
              />
              <Input
                label="Email (optional)"
                placeholder="alex@example.com"
                value={personEmail}
                onChange={(e) => setPersonEmail(e.target.value)}
              />
              <Input
                label="Notes (optional)"
                placeholder="Roommate, client, family..."
                value={personNotes}
                onChange={(e) => setPersonNotes(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-[var(--spacing-md)]">
              {editingPerson && (
                <Button
                  hierarchy="secondary-gray"
                  onClick={() => {
                    setEditingPerson(null);
                    setPersonName("");
                    setPersonEmail("");
                    setPersonNotes("");
                  }}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                size="md"
                hierarchy="primary"
                iconLeading={<UserPlus className="h-4 w-4" aria-hidden="true" />}
              >
                {editingPerson ? "Save Person" : "Add Person"}
              </Button>
            </div>
          </form>

          {data.people.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" aria-hidden="true" />}
              title="No people added yet"
              description="Add friends, family, roommates, or clients to track per-person transaction totals."
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 lg:grid-cols-3">
              {data.people.map((person) => {
                const st = stats.personStats[person.id] ?? {
                  count: 0,
                  expenseTotal: 0,
                  incomeTotal: 0,
                };
                return (
                  <div
                    key={person.id}
                    className="flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                      <div>
                        <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                          {person.name}
                        </h3>
                        <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {person.notes || person.email || "Linked contact"}
                        </p>
                      </div>
                      <Badge size="sm" color="brand">
                        {st.count} tx
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      <div className="flex flex-col">
                        <span className="type-text-xs-regular text-[var(--text-tertiary)]">
                          Spent: {formatMoney(st.expenseTotal, currency, privacyMode)}
                        </span>
                        <span className="type-text-xs-regular text-[var(--text-success-primary)]">
                          Received: {formatMoney(st.incomeTotal, currency, privacyMode)}
                        </span>
                      </div>
                      <div className="flex gap-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          onClick={() => {
                            setEditingPerson(person);
                            setPersonName(person.name);
                            setPersonEmail(person.email ?? "");
                            setPersonNotes(person.notes ?? "");
                          }}
                          className="px-[var(--spacing-md)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          destructive
                          onClick={() => deletePersonEntity(person.id)}
                          className="px-[var(--spacing-md)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "places" && (
        <div className="flex flex-col gap-[var(--spacing-3xl)]">
          <form
            onSubmit={handleSavePlace}
            className="flex flex-col gap-[var(--spacing-xl)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-3xl)] shadow-[var(--shadow-xs)]"
          >
            <div>
              <h2 className="type-text-lg-semibold text-[var(--text-primary)]">
                {editingPlace ? `Edit ${editingPlace.name}` : "Add Place / Merchant"}
              </h2>
              <p className="type-text-sm-regular text-[var(--text-tertiary)]">
                Track how much you spend at specific stores, restaurants, or cities.
              </p>
            </div>
            <div className="grid gap-[var(--spacing-xl)] sm:grid-cols-2">
              <Input
                label="Place Name"
                placeholder="e.g., Whole Foods Market"
                value={placeName}
                onChange={(e) => {
                  setPlaceName(e.target.value);
                  if (placeError) setPlaceError(undefined);
                }}
                destructive={Boolean(placeError)}
                hint={placeError}
              />
              <Input
                label="Location / Address (optional)"
                placeholder="Downtown, Online..."
                value={placeAddress}
                onChange={(e) => setPlaceAddress(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-[var(--spacing-md)]">
              {editingPlace && (
                <Button
                  hierarchy="secondary-gray"
                  onClick={() => {
                    setEditingPlace(null);
                    setPlaceName("");
                    setPlaceAddress("");
                  }}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                size="md"
                hierarchy="primary"
                iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                {editingPlace ? "Save Place" : "Add Place"}
              </Button>
            </div>
          </form>

          {data.places.length === 0 ? (
            <EmptyState
              icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
              title="No places added yet"
              description="Add merchants or locations to track location-based spending."
            />
          ) : (
            <div className="grid gap-[var(--spacing-2xl)] sm:grid-cols-2 lg:grid-cols-3">
              {data.places.map((place) => {
                const st = stats.placeStats[place.id] ?? {
                  count: 0,
                  expenseTotal: 0,
                  incomeTotal: 0,
                };
                return (
                  <div
                    key={place.id}
                    className="flex flex-col justify-between gap-[var(--spacing-lg)] rounded-[var(--radius-xl)] border border-[var(--border-secondary)] bg-[var(--bg-primary)] p-[var(--spacing-2xl)] shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex items-start justify-between gap-[var(--spacing-md)]">
                      <div>
                        <h3 className="type-text-md-semibold text-[var(--text-primary)]">
                          {place.name}
                        </h3>
                        <p className="type-text-xs-regular text-[var(--text-tertiary)]">
                          {place.address || "Tracked location"}
                        </p>
                      </div>
                      <Badge size="sm" color="blue-light">
                        {st.count} tx
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border-secondary)] pt-[var(--spacing-md)]">
                      <span className="type-text-sm-semibold tabular-nums text-[var(--text-primary)]">
                        Spent: {formatMoney(st.expenseTotal, currency, privacyMode)}
                      </span>
                      <div className="flex gap-[var(--spacing-xs)]">
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          onClick={() => {
                            setEditingPlace(place);
                            setPlaceName(place.name);
                            setPlaceAddress(place.address ?? "");
                          }}
                          className="px-[var(--spacing-md)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          hierarchy="tertiary-gray"
                          destructive
                          onClick={() => deletePlaceEntity(place.id)}
                          className="px-[var(--spacing-md)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Category Modal */}
      <Modal
        open={Boolean(editingCat)}
        onClose={() => setEditingCat(null)}
        title="Edit Category"
        description="Update name, icon, or badge color."
        icon={
          editingCat ? (
            <FinanceIcon name={editingCat.icon} className="h-5 w-5" />
          ) : undefined
        }
        maxWidthClass="max-w-[var(--width-sm)]"
      >
        {editingCat && (
          <EditCategoryModalForm
            key={editingCat.id}
            category={editingCat}
            onClose={() => setEditingCat(null)}
          />
        )}
      </Modal>
    </div>
  );
}
