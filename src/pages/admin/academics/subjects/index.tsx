import React, { useEffect, useState, useMemo } from "react";
import { ReusableTable, type Column } from "../../../../components/table";
import { useEnums } from "../../../../hooks/useEnums";
import { fetchClassesWithSubjects, createSubject } from "../../../../api/subjectServies";
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Typography,
  useMediaQuery,
  useTheme,
  Paper,
  Chip,
  Stack,
  alpha,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import CloseIcon from "@mui/icons-material/Close";
import { useAuth } from "../../../../context";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface ClassSubjectRow {
  subjectId: number;
  /**
   * 0 = Core (StreamType.None)
   * 1 = Science, 2 = Arts, 3 = Commercial
   * `null` is kept in the type only so we tolerate legacy payloads;
   * new code should always see `0` for core subjects.
   */
  stream: number | null;
  subjectType: number;
}

interface ClassSubjectsResponse {
  classId: string;
  className: string;
  subjects: ClassSubjectRow[];
}

interface SubjectAssignment {
  subjectId: number;
  subjectType: number;
  /** 0 = None (core); 1/2/3 = Science/Arts/Commercial */
  applicableStream: number;
}

interface EnumOption {
  value: number;
  name?: string;
  displayName?: string;
}

const SubjectAssignmentType = {
  Core: 1,
  Elective: 2,
} as const;

/**
 * Mirrors the backend `StreamType` enum.
 * `None` is a REAL value (0) — core subjects carry it.
 * Never send `null`; always send `0` for core subjects.
 */
const StreamType = {
  None: 0,
  Science: 1,
  Arts: 2,
  Commercial: 3,
} as const;

// Placeholder subjects that aren't real subjects — shown as labels, not checkboxes.
const PLACEHOLDER_SUBJECT_IDS = new Set<number>([901, 902]);

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

type ClassTier = "primary" | "junior" | "senior" | "unknown";

/**
 * Classifies a class by its name into one of the school tiers.
 *   "Primary 1", "PRY 3", "Pry. 2"          → primary
 *   "JSS 1", "J.S.S.2", "JSS3"              → junior
 *   "SSS 1", "SS 2", "S.S.S.3", "SS1"       → senior
 * Anything else → unknown (falls back to AcademicSubjects flat list).
 */
const getClassTier = (className?: string): ClassTier => {
  if (!className) return "unknown";
  const n = className.replace(/[\s.]/g, "").toUpperCase();

  if (/^S{1,3}[1-3]/.test(n)) return "senior";
  if (/^JSS[1-3]/.test(n)) return "junior";
  if (/^(P|PRY|PRIMARY)[1-6]/.test(n)) return "primary";

  return "unknown";
};

function pickEnum(
  enums: Record<string, unknown> | undefined,
  ...keys: string[]
): EnumOption[] {
  if (!enums) return [];
  for (const key of keys) {
    const raw = (enums as Record<string, unknown>)[key];
    if (Array.isArray(raw) && raw.length > 0) return raw as EnumOption[];
  }
  return [];
}

/** True when the row's stream represents a core subject (None or legacy null). */
function isCoreStream(stream: number | null | undefined): boolean {
  return stream == null || stream === StreamType.None;
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────
const Subjects = () => {
  const [data, setData] = useState<ClassSubjectsResponse[]>([]);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [sortBy, setSortBy] = useState<string>("className");
  const [order, setOrder] = useState<`asc` | `desc`>(`asc`);
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: "success" | "error";
  }>({ open: false, message: "", severity: "success" });

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassSubjectsResponse | null>(null);

  const [selectedSubjects, setSelectedSubjects] = useState<number[]>([]);

  const [isSeniorClass, setIsSeniorClass] = useState(false);
  const [selectedCore, setSelectedCore] = useState<number[]>([]);
  const [selectedScience, setSelectedScience] = useState<number[]>([]);
  const [selectedArts, setSelectedArts] = useState<number[]>([]);
  const [selectedCommercial, setSelectedCommercial] = useState<number[]>([]);

  const [classTier, setClassTier] = useState<ClassTier>("unknown");

  const [updating, setUpdating] = useState(false);

  const { apiClient, selectedAccount } = useAuth();
  const { enums, isLoading: isEnumLoading } = useEnums({ fetchPermissionData: false });
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const availableSubjects = useMemo(
    () => pickEnum(enums as any, "AcademicSubjects"),
    [enums]
  );

  const primaryEnums = useMemo(
    () => pickEnum(enums as any, "PrimarySubjects", "PrimarySubject"),
    [enums]
  );
  const juniorEnums = useMemo(
    () => pickEnum(enums as any, "JuniorSecondarySubjects", "JuniorSecondarySubject"),
    [enums]
  );

  const coreEnums = useMemo(
    () => pickEnum(enums as any, "SeniorCoreSubjects", "SeniorCoreSubject"),
    [enums]
  );
  const scienceEnums = useMemo(
    () => pickEnum(enums as any, "ScienceSubjects", "ScienceSubject"),
    [enums]
  );
  const artsEnums = useMemo(
    () => pickEnum(enums as any, "ArtsSubjects", "ArtsSubject"),
    [enums]
  );
  const commercialEnums = useMemo(
    () => pickEnum(enums as any, "CommercialSubjects", "CommercialSubject"),
    [enums]
  );

  const nonSeniorSubjectList = useMemo(() => {
    if (classTier === "primary" && primaryEnums.length > 0) return primaryEnums;
    if (classTier === "junior" && juniorEnums.length > 0) return juniorEnums;
    return availableSubjects;
  }, [classTier, primaryEnums, juniorEnums, availableSubjects]);

  const subjectMap = useMemo(() => {
    const all = [
      ...availableSubjects,
      ...primaryEnums,
      ...juniorEnums,
      ...coreEnums,
      ...scienceEnums,
      ...artsEnums,
      ...commercialEnums,
    ];
    const map: Record<string, string> = {};
    for (const item of all) {
      if (!item || item.value == null) continue;
      map[String(item.value)] = item.displayName || item.name || `Subject ${item.value}`;
    }
    return map;
  }, [
    availableSubjects,
    primaryEnums,
    juniorEnums,
    coreEnums,
    scienceEnums,
    artsEnums,
    commercialEnums,
  ]);

  const getSubjectName = (value?: number | null) => {
    if (value === undefined || value === null) return "Unknown";
    return subjectMap[String(value)] || `Unknown (${value})`;
  };

  const realCoreCount = selectedCore.filter((id) => !PLACEHOLDER_SUBJECT_IDS.has(id)).length;
  const departmentCounts = [
    selectedScience.length,
    selectedArts.length,
    selectedCommercial.length,
  ];
  const allDepartmentsEqual = departmentCounts.every((c) => c === departmentCounts[0]);
  const departmentSize = departmentCounts[0];

  // A subject can't be both core and a stream elective in the same class.
  const hasCoreElectiveOverlap =
    selectedCore.some((id) => selectedScience.includes(id)) ||
    selectedCore.some((id) => selectedArts.includes(id)) ||
    selectedCore.some((id) => selectedCommercial.includes(id));

  useEffect(() => {
    if (!isSeniorClass) return;
    const realCore = selectedCore.filter((id) => !PLACEHOLDER_SUBJECT_IDS.has(id));
    setSelectedSubjects([
      ...realCore,
      ...selectedScience,
      ...selectedArts,
      ...selectedCommercial,
    ]);
  }, [isSeniorClass, selectedCore, selectedScience, selectedArts, selectedCommercial]);

  useEffect(() => {
    if (!selectedAccount) return;
    setLoading(true);
    fetchClassesWithSubjects(selectedAccount, { page, pageLength: rowsPerPage })
      .then((response) => {
        setData(response.items);
        setTotalCount(response.itemCount);
      })
      .catch((err) => {
        console.error("Failed to fetch classes with subjects", err);
        setSnackbar({ open: true, message: "Failed to fetch classes", severity: "error" });
        setData([]);
        setTotalCount(0);
      })
      .finally(() => setLoading(false));
  }, [selectedAccount, page, rowsPerPage]);

  const renderSubjects = (subjects: ClassSubjectRow[]) => {
    if (!subjects || subjects.length === 0) {
      return (
        <Chip
          label="Not assigned"
          size="small"
          variant="outlined"
          sx={{ color: theme.palette.text.secondary, borderColor: theme.palette.text.secondary }}
        />
      );
    }
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {subjects.map((s, idx) => {
          const streamLabel =
            s.stream === StreamType.Science ? "Sci" :
              s.stream === StreamType.Arts ? "Art" :
                s.stream === StreamType.Commercial ? "Com" :
                  isCoreStream(s.stream) ? "Core" : "";
          return (
            <Chip
              key={`${s.subjectId}-${idx}`}
              label={streamLabel ? `${getSubjectName(s.subjectId)} (${streamLabel})` : getSubjectName(s.subjectId)}
              size="small"
              variant="outlined"
              sx={{
                color: theme.palette.text.secondary,
                borderColor: alpha(theme.palette.text.secondary, 0.4),
                fontWeight: 600,
              }}
            />
          );
        })}
      </Stack>
    );
  };

  const handleEdit = (row: ClassSubjectsResponse) => {
    const tier = getClassTier(row.className);
    const senior = tier === "senior";

    setSelectedClass(row);
    setClassTier(tier);
    setIsSeniorClass(senior);

    if (senior) {
      const existing = row.subjects || [];
      // Treat both legacy null and new 0 (StreamType.None) as core.
      const core = existing.filter((s) => isCoreStream(s.stream)).map((s) => s.subjectId);
      const science = existing.filter((s) => s.stream === StreamType.Science).map((s) => s.subjectId);
      const arts = existing.filter((s) => s.stream === StreamType.Arts).map((s) => s.subjectId);
      const commercial = existing.filter((s) => s.stream === StreamType.Commercial).map((s) => s.subjectId);

      setSelectedCore(core);
      setSelectedScience(science);
      setSelectedArts(arts);
      setSelectedCommercial(commercial);
    } else {
      setSelectedCore([]);
      setSelectedScience([]);
      setSelectedArts([]);
      setSelectedCommercial([]);
      setSelectedSubjects(existingIds(row.subjects));
    }

    setEditModalOpen(true);
  };

  const handleSubjectToggle = (subjectValue: number) => {
    setSelectedSubjects((prev) =>
      prev.includes(subjectValue)
        ? prev.filter((s) => s !== subjectValue)
        : [...prev, subjectValue]
    );
  };

  const toggleInCategory = (
    value: number,
    current: number[],
    setter: React.Dispatch<React.SetStateAction<number[]>>
  ) => {
    setter(current.includes(value) ? current.filter((v) => v !== value) : [...current, value]);
  };

  const handleSaveSubjects = async () => {
    if (!selectedClass || !selectedAccount) return;

    if (isSeniorClass) {
      if (realCoreCount === 0) {
        setSnackbar({ open: true, message: "Please choose at least one real core subject.", severity: "error" });
        return;
      }
      if (departmentSize === 0) {
        setSnackbar({ open: true, message: "Please choose at least one subject in each department.", severity: "error" });
        return;
      }
      if (!allDepartmentsEqual) {
        setSnackbar({
          open: true,
          message: "Science, Arts, and Commercial must each have the same number of subjects.",
          severity: "error",
        });
        return;
      }
      if (hasCoreElectiveOverlap) {
        setSnackbar({
          open: true,
          message:
            "A subject can't be both core and a stream elective in the same class. " +
            "Remove it from one list before saving.",
          severity: "error",
        });
        return;
      }
    }

    setUpdating(true);
    try {
      let subjectAssignments: SubjectAssignment[];

      if (isSeniorClass) {
        const realCore = selectedCore.filter((id) => !PLACEHOLDER_SUBJECT_IDS.has(id));
        subjectAssignments = [
          ...realCore.map<SubjectAssignment>((id) => ({
            subjectId: id,
            subjectType: SubjectAssignmentType.Core,
            applicableStream: StreamType.None,
          })),
          ...selectedScience.map<SubjectAssignment>((id) => ({
            subjectId: id,
            subjectType: SubjectAssignmentType.Elective,
            applicableStream: StreamType.Science,
          })),
          ...selectedArts.map<SubjectAssignment>((id) => ({
            subjectId: id,
            subjectType: SubjectAssignmentType.Elective,
            applicableStream: StreamType.Arts,
          })),
          ...selectedCommercial.map<SubjectAssignment>((id) => ({
            subjectId: id,
            subjectType: SubjectAssignmentType.Elective,
            applicableStream: StreamType.Commercial,
          })),
        ];
      } else {
        subjectAssignments = selectedSubjects.map<SubjectAssignment>((id) => ({
          subjectId: id,
          subjectType: SubjectAssignmentType.Core,
          applicableStream: StreamType.None,
        }));
      }

      await createSubject(apiClient, {
        classId: selectedClass.classId,
        subjectAssignments,
      });

      setSnackbar({ open: true, message: "Subjects assigned successfully", severity: "success" });

      const response = await fetchClassesWithSubjects(selectedAccount, {
        page,
        pageLength: rowsPerPage,
      });
      setData(response.items);
      setTotalCount(response.itemCount);

      setEditModalOpen(false);
      setSelectedClass(null);
    } catch (error: any) {
      console.error("Failed to assign subjects", error);
      setSnackbar({
        open: true,
        message: error.response?.data?.title || "Failed to assign subjects",
        severity: "error",
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleCloseModal = () => {
    setEditModalOpen(false);
    setSelectedClass(null);
    setSelectedSubjects([]);
    setSelectedCore([]);
    setSelectedScience([]);
    setSelectedArts([]);
    setSelectedCommercial([]);
    setIsSeniorClass(false);
    setClassTier("unknown");
  };

  const columns: Column[] = [
    { id: "className", label: "Class Name", minWidth: 200, sortable: true },
    {
      id: "subjects",
      label: "Subjects Offered",
      minWidth: 300,
      sortable: false,
      format: (value: ClassSubjectRow[]) => renderSubjects(value),
    },
  ];

  const actionColumn = {
    label: "Actions",
    minWidth: 100,
    align: "center" as const,
    render: (row: ClassSubjectsResponse) => (
      <IconButton aria-label="edit" onClick={() => handleEdit(row)}>
        <EditIcon color="primary" />
      </IconButton>
    ),
  };

  const handlePageChange = (_event: unknown, newPage: number) => setPage(newPage + 1);
  const handleRowsPerPageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(1);
  };
  const handleSortChange = (sortByField: string, sortOrder: "asc" | "desc") => {
    setSortBy(sortByField);
    setOrder(sortOrder);
    setPage(1);
  };

  if (loading || isEnumLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="240px">
        <CircularProgress />
      </Box>
    );
  }

  const seniorBlocked =
    isSeniorClass &&
    (!(allDepartmentsEqual && departmentSize > 0 && realCoreCount > 0) ||
      hasCoreElectiveOverlap);

  const nonSeniorTitle =
    classTier === "primary" ? "Primary Subjects" :
      classTier === "junior" ? "Junior Secondary Subjects" :
        "Subjects";

  return (
    <div>
      <ReusableTable
        title="Subject List"
        columns={columns}
        data={data}
        defaultRowsPerPage={rowsPerPage}
        rowsPerPageOptions={[10, 25, 50]}
        showActionColumn
        actionColumn={actionColumn}
        sortBy={sortBy}
        order={order}
        onSortChange={handleSortChange}
        page={page - 1}
        onPageChange={handlePageChange}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={handleRowsPerPageChange}
        totalCount={totalCount}
        loading={loading || isEnumLoading}
        showCheckboxes={false}
        showSorting
        showPagination
      />

      <Dialog
        open={editModalOpen}
        onClose={handleCloseModal}
        maxWidth={isSeniorClass ? "md" : "sm"}
        fullWidth
        fullScreen={isMobile}
        PaperProps={{
          sx: {
            borderRadius: isMobile ? 0 : 2,
            margin: isMobile ? 0 : 2,
            bgcolor: theme.palette.background.default,
          },
        }}
      >
        <DialogTitle
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `1px solid ${theme.palette.divider}`,
            pb: 2,
            bgcolor: theme.palette.background.default,
          }}
        >
          <Box>
            <Typography variant="h6" component="span">
              Edit Subjects: {selectedClass?.className}
            </Typography>
            {isSeniorClass && (
              <Typography variant="caption" display="block" color="text.secondary">
                Senior secondary — departments must each have the same count.
              </Typography>
            )}
            {!isSeniorClass && classTier !== "unknown" && (
              <Typography variant="caption" display="block" color="text.secondary">
                {nonSeniorTitle} — all students in this class take the same subjects.
              </Typography>
            )}
          </Box>
          <IconButton onClick={handleCloseModal} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ mt: 2 }}>
          {isSeniorClass ? (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Tick the subjects offered per department. Core subjects are taken by
                every student; Science, Arts, and Commercial must each have the same
                number of subjects.
              </Typography>

              {coreEnums.length === 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  Senior-secondary subject lists didn't load. Check that the backend
                  exposes the four enums (`SeniorCoreSubject`, `ScienceSubject`,
                  `ArtsSubject`, `CommercialSubject`).
                </Alert>
              )}

              <Stack spacing={2}>
                <SubjectGroup
                  title="Core Subjects"
                  subtitle="Every student in this class takes these"
                  subjects={coreEnums}
                  selected={selectedCore}
                  onToggle={(v) => toggleInCategory(v, selectedCore, setSelectedCore)}
                  color="primary"
                  lockPlaceholders
                />
                <SubjectGroup
                  title="Science Department"
                  subtitle="For students in the Science stream"
                  subjects={scienceEnums}
                  selected={selectedScience}
                  onToggle={(v) => toggleInCategory(v, selectedScience, setSelectedScience)}
                  color="success"
                />
                <SubjectGroup
                  title="Arts / Humanities Department"
                  subtitle="For students in the Arts stream"
                  subjects={artsEnums}
                  selected={selectedArts}
                  onToggle={(v) => toggleInCategory(v, selectedArts, setSelectedArts)}
                  color="warning"
                />
                <SubjectGroup
                  title="Commercial Department"
                  subtitle="For students in the Commercial stream"
                  subjects={commercialEnums}
                  selected={selectedCommercial}
                  onToggle={(v) => toggleInCategory(v, selectedCommercial, setSelectedCommercial)}
                  color="info"
                />

                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: 1,
                    bgcolor:
                      allDepartmentsEqual && departmentSize > 0 && !hasCoreElectiveOverlap
                        ? alpha(theme.palette.success.main, 0.08)
                        : alpha(theme.palette.warning.main, 0.08),
                    border: `1px solid ${allDepartmentsEqual && departmentSize > 0 && !hasCoreElectiveOverlap
                      ? alpha(theme.palette.success.main, 0.3)
                      : alpha(theme.palette.warning.main, 0.3)
                      }`,
                  }}
                >
                  <Typography variant="caption" sx={{ display: "block" }}>
                    Core: <strong>{realCoreCount}</strong> &middot; Science:{" "}
                    <strong>{selectedScience.length}</strong> &middot; Arts:{" "}
                    <strong>{selectedArts.length}</strong> &middot; Commercial:{" "}
                    <strong>{selectedCommercial.length}</strong>
                  </Typography>
                  {!allDepartmentsEqual && departmentSize > 0 && (
                    <Typography
                      variant="caption"
                      color="warning.main"
                      sx={{ mt: 0.5, display: "block" }}
                    >
                      Science, Arts, and Commercial must each have the same number.
                    </Typography>
                  )}
                  {hasCoreElectiveOverlap && (
                    <Typography
                      variant="caption"
                      color="error.main"
                      sx={{ mt: 0.5, display: "block" }}
                    >
                      A subject is checked in both Core and a stream. Remove it from one list.
                    </Typography>
                  )}
                </Box>
              </Stack>
            </>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {classTier === "primary"
                  ? "Select the subjects offered in this primary class."
                  : classTier === "junior"
                    ? "Select the subjects offered in this junior secondary class."
                    : "Select the subjects offered for this class."}
              </Typography>

              {nonSeniorSubjectList.length === 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {classTier === "primary"
                    ? "PrimarySubjects enum not exposed by the API — falling back to AcademicSubjects."
                    : classTier === "junior"
                      ? "JuniorSecondarySubjects enum not exposed by the API — falling back to AcademicSubjects."
                      : "Subject list not available."}
                </Alert>
              )}

                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    maxHeight: isMobile ? "calc(100vh - 200px)" : 400,
                    overflow: "auto",
                    bgcolor: theme.palette.background.default,
                  }}
                >
                  <FormControl component="fieldset" fullWidth>
                    <FormGroup>
                      {nonSeniorSubjectList.length > 0 ? (
                        nonSeniorSubjectList.map((subject) => (
                          <FormControlLabel
                            key={subject.value}
                            control={
                              <BigCheckbox
                                checked={selectedSubjects.includes(subject.value)}
                                onChange={() => handleSubjectToggle(subject.value)}
                                color="primary"
                              />
                            }
                            label={
                              <Typography
                                component="span"
                                sx={{
                                  fontSize: "1rem",
                                  fontWeight: selectedSubjects.includes(subject.value) ? 600 : 400,
                                  color: selectedSubjects.includes(subject.value)
                                    ? theme.palette.primary.main
                                    : theme.palette.text.primary,
                                  transition: "all 0.15s ease",
                                }}
                              >
                                {subject.displayName || subject.name}
                              </Typography>
                            }
                            sx={{
                              py: 0.5,
                              px: 0.5,
                              borderRadius: "8px",
                              transition: "all 0.15s ease",
                              "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.04) },
                            }}
                          />
                        ))
                      ) : (
                        <Typography variant="body2" color="text.secondary" align="center">
                          No subjects available
                        </Typography>
                      )}
                    </FormGroup>
                  </FormControl>
                </Paper>

                {selectedSubjects.length > 0 && (
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      Selected subjects: {selectedSubjects.length}
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 1 }}>
                      {selectedSubjects.map((subjectValue) => (
                        <Chip
                          key={subjectValue}
                          label={getSubjectName(subjectValue)}
                          size="small"
                          onDelete={() => handleSubjectToggle(subjectValue)}
                          deleteIcon={<CloseIcon />}
                        />
                      ))}
                    </Stack>
                  </Box>
                )}
              </>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            p: 2,
            borderTop: `1px solid ${theme.palette.divider}`,
            gap: 1,
          }}
        >
          <Button onClick={handleCloseModal} disabled={updating}>
            Cancel
          </Button>
          <Button
            onClick={handleSaveSubjects}
            variant="contained"
            color="primary"
            disabled={updating || seniorBlocked}
            startIcon={updating ? <CircularProgress size={20} /> : null}
          >
            {updating ? "Saving..." : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function existingIds(rows: ClassSubjectRow[] | undefined): number[] {
  return (rows || []).map((s) => s.subjectId);
}

// ─────────────────────────────────────────────────────────────────────────────
// BigCheckbox — shared visual for both non-senior and senior lists
// ─────────────────────────────────────────────────────────────────────────────
function BigCheckbox({
  checked,
  onChange,
  color,
  disabled = false,
}: {
  checked: boolean;
  onChange: () => void;
  color: "primary" | "success" | "warning" | "info";
  disabled?: boolean;
}) {
  const theme = useTheme();
  const size = 28;

  return (
    <Checkbox
      checked={checked}
      onChange={onChange}
      color={color}
      disabled={disabled}
      icon={
        <Box
          sx={{
            width: size,
            height: size,
            borderRadius: "6px",
            border: `2px solid ${alpha(theme.palette.text.secondary, 0.55)}`,
            bgcolor: alpha(theme.palette.background.paper, 0.6),
            transition: "all 0.15s ease",
          }}
        />
      }
      checkedIcon={
        <Box
          sx={{
            width: size,
            height: size,
            borderRadius: "6px",
            bgcolor: theme.palette[color].main,
            border: `2px solid ${theme.palette[color].main}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: theme.palette[color].contrastText,
            transition: "all 0.15s ease",
            boxShadow: `0 2px 8px ${alpha(theme.palette[color].main, 0.45)}`,
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="4 12 10 18 20 6" />
          </svg>
        </Box>
      }
      sx={{
        p: 0.75,
        "&:hover": {
          bgcolor: alpha(theme.palette[color].main, 0.08),
          borderRadius: "8px",
        },
        "&.Mui-disabled": {
          opacity: 0.5,
          cursor: "not-allowed",
        },
      }}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SubjectGroup — senior classes, uses BigCheckbox
// ─────────────────────────────────────────────────────────────────────────────
function SubjectGroup({
  title,
  subtitle,
  subjects,
  selected,
  onToggle,
  color,
  lockPlaceholders = false,
}: {
  title: string;
  subtitle: string;
  subjects: EnumOption[];
  selected: number[];
  onToggle: (value: number) => void;
  color: "primary" | "success" | "warning" | "info";
  lockPlaceholders?: boolean;
}) {
  const theme = useTheme();
  return (
    <Paper
      variant="outlined"
      sx={{
        borderColor: alpha(theme.palette[color].main, 0.4),
        overflow: "hidden",
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.25,
          bgcolor: theme.palette.background.default,
          borderBottom: `1px solid ${alpha(theme.palette[color].main, 0.2)}`,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {title}{" "}
          <Typography component="span" variant="caption" color="text.secondary">
            ({selected.length} selected)
          </Typography>
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>
      <Box sx={{ p: 1.5, maxHeight: 280, overflowY: "auto", bgcolor: theme.palette.background.default }}>
        <FormGroup>
          {subjects.length === 0 && (
            <Typography variant="caption" color="text.secondary" align="center">
              Loading…
            </Typography>
          )}
          {subjects.map((s) => {
            const isPlaceholder = lockPlaceholders && PLACEHOLDER_SUBJECT_IDS.has(s.value);
            const isChecked = !isPlaceholder && selected.includes(s.value);
            return (
              <FormControlLabel
                key={s.value}
                control={
                  <BigCheckbox
                    checked={isChecked}
                    onChange={() => !isPlaceholder && onToggle(s.value)}
                    color={color}
                    disabled={isPlaceholder}
                  />
                }
                label={
                  <Typography
                    component="span"
                    sx={{
                      fontSize: "1rem",
                      fontWeight: isChecked ? 600 : 400,
                      color: isChecked
                        ? theme.palette[color].main
                        : theme.palette.text.primary,
                      transition: "all 0.15s ease",
                    }}
                  >
                    {s.displayName || s.name || `Subject ${s.value}`}
                    {isPlaceholder && (
                      <Typography
                        component="span"
                        variant="caption"
                        color="text.secondary"
                        sx={{ ml: 1 }}
                      >
                        (pick a specific one)
                      </Typography>
                    )}
                  </Typography>
                }
                sx={{
                  py: 0.5,
                  px: 0.5,
                  borderRadius: "8px",
                  transition: "all 0.15s ease",
                  "&:hover": { bgcolor: alpha(theme.palette[color].main, 0.04) },
                }}
              />
            );
          })}
        </FormGroup>
      </Box>
    </Paper>
  );
}

export default Subjects;