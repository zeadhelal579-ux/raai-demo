import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import {
  Badge,
  Button,
  CheckboxRow,
  EmptyState,
  Field,
  Input,
  Kbd,
  PageHeader,
  Panel,
  SegmentedControl,
  Skeleton,
  useToast,
} from "@raai/ui";
import {
  BoundingBoxEditor,
  roundBox,
  type Box,
} from "@raai/ui/annotation";
import {
  approveLabelingTask,
  getLabelingQueue,
  rejectLabelingTask,
} from "@raai/api-client";
import type { LabelingSubmission, LabelingTask } from "@raai/types";
import { QueryState } from "../../../app/data/QueryState";
import { apiClient } from "../../../app/data/apiClient";
import { qk } from "../../../app/data/queryKeys";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { DISEASE_CLASSES } from "../diseaseClasses";
import { useFormat } from "../../../features/common/useFormat";

type Posture = LabelingSubmission["posture"];
const POSTURES: Posture[] = ["STANDING", "LYING", "WALKING", "UNKNOWN"];
const BCS = ["1", "2", "3", "4", "5"] as const;
const WEIGHT_MIN = 50;
const WEIGHT_MAX = 1200;
const QUEUE_LIMIT = 100;
const QUEUE_KEY = { limit: QUEUE_LIMIT };

function toPosture(value: string | undefined): Posture {
  return POSTURES.includes(value as Posture) ? (value as Posture) : "UNKNOWN";
}

/** "Suggested" until the labeler changes the value, then "Edited". Nothing when the model had no suggestion. */
function SuggestionChip({ state }: { state: "suggested" | "edited" | null }) {
  const { t } = useTranslation();
  if (!state) return null;
  return (
    <Badge tone={state === "edited" ? "warn" : "info"}>
      {t(`labeling.${state}`)}
    </Badge>
  );
}

interface FormProps {
  task: LabelingTask;
  position: number;
  busy: boolean;
  canNavigate: boolean;
  onApprove: (submission: LabelingSubmission) => void;
  onReject: () => void;
  onNavigate: (direction: 1 | -1) => void;
}

function LabelWorkspace({
  task,
  position,
  busy,
  canNavigate,
  onApprove,
  onReject,
  onNavigate,
}: FormProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const suggestion = task.llmSuggestions;
  const initialWeight =
    suggestion.weight !== undefined ? String(suggestion.weight) : "";
  const initialPosture = toPosture(suggestion.posture);
  const initialBcs = String(suggestion.bodyConditionScore ?? 3);
  const initialDisease = suggestion.diseaseLabel ?? "Healthy";

  const [box, setBox] = useState<Box | null>(task.suggestedBox ?? null);
  const [weight, setWeight] = useState(initialWeight);
  const [posture, setPosture] = useState<Posture>(initialPosture);
  const [bcs, setBcs] = useState(initialBcs);
  const [disease, setDisease] = useState(initialDisease);

  const weightNumber = weight.trim() === "" ? undefined : Number(weight);
  const weightInvalid =
    weightNumber !== undefined &&
    (!Number.isFinite(weightNumber) ||
      weightNumber < WEIGHT_MIN ||
      weightNumber > WEIGHT_MAX);
  const canApprove = Boolean(box) && !weightInvalid && !busy;

  const state = (hasSuggestion: boolean, changed: boolean) =>
    hasSuggestion ? (changed ? "edited" : "suggested") : null;

  const approve = () => {
    if (!box || weightInvalid || busy) return;
    onApprove({
      boundingBox: roundBox(box),
      weightKg: weightNumber,
      posture,
      bodyConditionScore: Number(bcs),
      diseaseLabel: disease,
    });
  };

  // Keyboard shortcuts (spec §6.10). They stay out of the way of typing, of
  // the controls' own keys, and of the box editor, which uses the arrows.
  const handlers = useRef({ approve, onReject, onNavigate });
  handlers.current = { approve, onReject, onNavigate };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
        return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      const inputType = (target as HTMLInputElement | null)?.type;
      const typing =
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable ||
        (tag === "INPUT" && !["radio", "checkbox"].includes(inputType ?? ""));
      if (typing || document.querySelector('[role="dialog"]')) return;
      const onControl =
        tag === "INPUT" ||
        tag === "BUTTON" ||
        tag === "A" ||
        target?.getAttribute("role") === "radio";
      const inEditor = Boolean(target?.closest("[data-editor-surface]"));

      if (event.key === " ") {
        if (onControl) return;
        event.preventDefault();
        handlers.current.approve();
      } else if (event.key === "r" || event.key === "R") {
        handlers.current.onReject();
      } else if (event.key === "s" || event.key === "S") {
        handlers.current.onNavigate(1);
      } else if (/^[1-9]$/.test(event.key)) {
        const item = DISEASE_CLASSES[Number(event.key) - 1];
        if (item) setDisease(item.value);
      } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        if (onControl || inEditor) return;
        // Arrow keys follow what is on screen: in right-to-left the "next" button sits on the
        // left (its chevron is mirrored), so ← advances there, exactly like SegmentedControl.
        const forwardKey =
          document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
        handlers.current.onNavigate(event.key === forwardKey ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const camera = task.cameraName ?? t("labeling.unknownCamera");

  return (
    <>
      <div className="grid gap-4 md:gap-6 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel
          title={t("labeling.frame")}
          className="lg:col-span-2 xl:col-span-1"
          actions={
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canNavigate}
                onClick={() => onNavigate(-1)}
                aria-label={t("labeling.previousTask")}
              >
                <ChevronLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!canNavigate}
                onClick={() => onNavigate(1)}
                aria-label={t("labeling.nextTask")}
              >
                <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <BoundingBoxEditor
              imageUrl={task.imageUrl}
              alt={t("labeling.frameAlt", { n: position, camera })}
              value={box}
              onChange={setBox}
              suggestion={task.suggestedBox ?? null}
              disabled={busy}
              labels={{
                group: t("labeling.editor.group"),
                instructions: t("labeling.editor.instructions"),
                coordinates: (b) =>
                  t("labeling.editor.coordinates", {
                    x: b.x,
                    y: b.y,
                    width: b.width,
                    height: b.height,
                  }),
                noBox: t("labeling.editor.noBox"),
                reset: t("labeling.editor.reset"),
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Badge tone="neutral">{camera}</Badge>
              {task.capturedAt && (
                <Badge tone="neutral">{f.dateTime(task.capturedAt)}</Badge>
              )}
              <Badge tone="neutral">
                {t("labeling.quality", { value: f.percent(task.qualityScore) })}
              </Badge>
              <Badge tone="neutral">
                {t("labeling.occlusion", { value: f.percent(task.occlusion) })}
              </Badge>
            </div>
          </div>
        </Panel>

        <Panel title={t("labeling.llmSuggestion")}>
          <div className="flex flex-col gap-5">
            <Field
              label={
                <span className="flex items-center gap-2">
                  {t("labeling.weight")}
                  <SuggestionChip
                    state={state(initialWeight !== "", weight !== initialWeight)}
                  />
                </span>
              }
              helperText={t("labeling.weightHelp")}
              error={
                weightInvalid
                  ? t("labeling.weightInvalid", {
                      min: f.number(WEIGHT_MIN),
                      max: f.number(WEIGHT_MAX),
                    })
                  : undefined
              }
            >
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={weight}
                disabled={busy}
                onChange={(e) => setWeight(e.target.value)}
              />
            </Field>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 flex items-center gap-2 text-sm font-medium text-fg">
                {t("labeling.posture")}
                <SuggestionChip
                  state={state(Boolean(suggestion.posture), posture !== initialPosture)}
                />
              </legend>
              <SegmentedControl
                aria-label={t("labeling.posture")}
                value={posture}
                onChange={setPosture}
                options={POSTURES.map((p) => ({
                  value: p,
                  label: t(`labeling.postures.${p}`),
                }))}
              />
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 flex items-center gap-2 text-sm font-medium text-fg">
                {t("labeling.bodyConditionScore")}
                <SuggestionChip
                  state={state(
                    suggestion.bodyConditionScore !== undefined,
                    bcs !== initialBcs,
                  )}
                />
              </legend>
              <SegmentedControl
                aria-label={t("labeling.bodyConditionScore")}
                value={bcs as (typeof BCS)[number]}
                onChange={setBcs}
                options={BCS.map((s) => ({ value: s, label: f.number(Number(s)) }))}
              />
            </fieldset>

            <fieldset className="flex flex-col">
              <legend className="mb-1 flex items-center gap-2 text-sm font-medium text-fg">
                {t("labeling.diseaseLabel")}
                <SuggestionChip
                  state={state(
                    Boolean(suggestion.diseaseLabel),
                    disease !== initialDisease,
                  )}
                />
              </legend>
              {DISEASE_CLASSES.map((item, index) => (
                <CheckboxRow
                  key={item.value}
                  type="radio"
                  name="disease-label"
                  value={item.value}
                  checked={disease === item.value}
                  onChange={() => setDisease(item.value)}
                  disabled={busy}
                  label={
                    <span className="flex flex-1 items-center justify-between gap-3">
                      {t(`labeling.diseases.${item.key}`)}
                      <Kbd>{f.number(index + 1)}</Kbd>
                    </span>
                  }
                />
              ))}
            </fieldset>
          </div>
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-line bg-canvas/90 backdrop-blur max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:border-t max-md:px-4 max-md:py-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button variant="danger" disabled={busy} onClick={onReject}>
          {t("labeling.reject")}
          <Kbd>R</Kbd>
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !canNavigate}
          onClick={() => onNavigate(1)}
        >
          {t("labeling.skip")}
          <Kbd>S</Kbd>
        </Button>
        <Button
          variant="primary"
          className="ms-auto"
          disabled={!canApprove}
          loading={busy}
          onClick={approve}
        >
          {t("labeling.approveNext")}
          <Kbd>{t("labeling.spaceKey")}</Kbd>
        </Button>
        {!box && (
          <p className="w-full text-sm text-fg-muted" role="status">
            {t("labeling.boxRequired")}
          </p>
        )}
      </div>
    </>
  );
}

export default function LabelingToolPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  useDocumentTitle(t("nav.labelingTool"));

  const query = useQuery({
    queryKey: qk.labelingQueue(QUEUE_KEY),
    queryFn: () => getLabelingQueue(apiClient, QUEUE_LIMIT),
  });
  const [cursor, setCursor] = useState(0);
  const [done, setDone] = useState(0);

  const tasks = query.data ?? [];
  const index = tasks.length ? cursor % tasks.length : 0;
  const current = tasks[index];
  const total = done + tasks.length;

  const finish = (task: LabelingTask, message: string) => {
    queryClient.setQueryData<LabelingTask[]>(qk.labelingQueue(QUEUE_KEY), (prev) =>
      prev?.filter((t2) => t2.id !== task.id),
    );
    setDone((d) => d + 1);
    pushToast({ tone: "success", title: message });
  };

  const approve = useMutation({
    mutationFn: (args: { task: LabelingTask; submission: LabelingSubmission }) =>
      approveLabelingTask(apiClient, args.task.id, args.submission),
    onSuccess: (_r, { task }) => finish(task, t("labeling.approved", { n: done + index + 1 })),
    onError: () =>
      pushToast({ tone: "danger", title: t("labeling.saveFailed") }),
  });
  const reject = useMutation({
    mutationFn: (task: LabelingTask) => rejectLabelingTask(apiClient, task.id),
    onSuccess: (_r, task) => finish(task, t("labeling.rejected", { n: done + index + 1 })),
    onError: () =>
      pushToast({ tone: "danger", title: t("labeling.saveFailed") }),
  });
  const busy = approve.isPending || reject.isPending;

  // After a decision the old task unmounts; keep the keyboard on the picture
  // so Space, R, S and the arrows keep working without a click.
  const lastTask = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastTask.current && current && lastTask.current !== current.id) {
      document
        .querySelector<HTMLElement>("[data-editor-surface]")
        ?.focus({ preventScroll: true });
    }
    lastTask.current = current?.id;
  }, [current]);

  const navigate = (direction: 1 | -1) => {
    if (tasks.length < 2) return;
    setCursor((index + direction + tasks.length) % tasks.length);
  };

  return (
    <>
      <PageHeader
        title={t("nav.labelingTool")}
        description={t("labeling.description")}
        actions={
          current ? (
            <p className="flex items-center gap-3 text-sm text-fg-muted">
              <span
                className="font-mono text-fg tabular-nums"
                aria-live="polite"
                data-testid="task-position"
              >
                {t("labeling.taskProgress", {
                  current: f.number(done + index + 1),
                  total: f.number(total),
                })}
              </span>
              <span
                role="progressbar"
                aria-label={t("labeling.progressLabel")}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                className="block h-2 w-32 overflow-hidden rounded-full bg-raised"
              >
                <span
                  className="block h-full bg-primary transition-[width] duration-200 ease-standard"
                  style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                />
              </span>
            </p>
          ) : undefined
        }
      />
      <QueryState
        query={query}
        errorTitle={t("labeling.errorTitle")}
        skeleton={
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-96 lg:col-span-2" />
            <Skeleton className="h-96" />
          </div>
        }
        isEmpty={() => !current}
        empty={
          <EmptyState
            icon={CircleCheck}
            title={t("labeling.queueEmpty")}
            description={t("labeling.emptyBody")}
          />
        }
      >
        {() =>
          current && (
            <div className="flex flex-col gap-4 md:gap-6">
              <LabelWorkspace
                key={current.id}
                task={current}
                position={done + index + 1}
                busy={busy}
                canNavigate={tasks.length > 1}
                onApprove={(submission) => approve.mutate({ task: current, submission })}
                onReject={() => !busy && reject.mutate(current)}
                onNavigate={navigate}
              />
            </div>
          )
        }
      </QueryState>
    </>
  );
}
