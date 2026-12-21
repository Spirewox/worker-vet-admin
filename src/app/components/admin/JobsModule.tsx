import { Copy, FileText, FlatIcon, JOB_ICONS, MapPin, Plus, Search, Send, jobIcon } from "../brand/icons";
import { ActionMenu } from "../brand/ActionMenu";
import { useConfirm } from "../brand/Confirm";
import { DataTable } from "../brand/DataTable";
import { Dropdown } from "../brand/Dropdown";
import { Tip } from "../brand/Tip";
import { EmptyState } from "../brand/EmptyState";
import { FilterChips, FilterPanel } from "../brand/FilterPanel";
import { LoadingCards, LoadingTable } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { useEffect, useState } from "react"
import { useJobApplicants, useJobs, useJobStats } from "../../hooks/useJobs";
import type { ApplicationStatus } from "../../hooks/useJobs";
import { StatCard } from "../AdminDashboard";
import { useAuth } from "../../context/AuthContext";
import type { Department } from "../../interface/settings.interface";
import { useDepartments } from "../../hooks/useSettings";
import type { IJob } from "../../interface/job.interface";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { adFromJob } from "../../lib/jobAd";
import { formatDate } from "../../lib/format";
import { jobLink } from "../../lib/jobLink";
import { CandidateRecord, type RecordOf, type RecordPane } from "./CandidateRecord";
import { HiringFlow, type HiringStep } from "./HiringFlow";
import { JobAdCanvas, JobAdDialog } from "./JobAdDialog";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { toast } from "react-toastify";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../ui/pagination";

const JobsModule = () => {
    const { user } = useAuth()
    const [page, setPage] = useState(1)
    const limit = 20
    const applicantLimit = 10
    const { data: departmentsData } = useDepartments()
    const [isEditing, setIsEditing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentJob, setCurrentJob] = useState<Partial<IJob>>({});
    const [selectedApplicantsJob, setSelectedApplicantsJob] = useState<IJob | null>(null);
    const [applicantsPage, setApplicantsPage] = useState(1);
    const confirm = useConfirm();
    const [adJob, setAdJob] = useState<IJob | null>(null);
    const [record, setRecord] = useState<{ of: RecordOf; start: RecordPane } | null>(null);
    const [hiring, setHiring] = useState<HiringStep | null>(null);

    // Filters
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

    useEffect(() => {
        const h = setTimeout(() => setDebouncedSearch(search.trim()), 400);
        return () => clearTimeout(h);
    }, [search]);
    useEffect(() => { setPage(1); }, [debouncedSearch, departmentFilter]);

    const [view, setView] = useViewMode('jobs');
    const startNew = () => { setCurrentJob({}); setIsEditing(true); };
    const startEdit = (job: IJob) => { setCurrentJob({ ...job, department: (job.department as Department)._id }); setIsEditing(true); };
    const hasFilters = !!debouncedSearch || !!departmentFilter || statusFilter !== 'all';
    const clearFilters = () => { setSearch(''); setDebouncedSearch(''); setDepartmentFilter(''); setStatusFilter('all'); };

    const { data: jobsData, isLoading: jobsLoading, refetch: refetchJobs } = useJobs(!!user && user.role == "admin", { page, limit, search: debouncedSearch || undefined, department: departmentFilter || undefined })
    const { data: jobStats } = useJobStats(!!user && user.role == "admin")

    const visibleJobs = (jobsData?.data ?? []).filter(j =>
        statusFilter === 'all' ? true : statusFilter === 'active' ? j.is_active : !j.is_active
    );
    const { data: applicantsData, isLoading: applicantsLoading, refetch: refetchApplicants } = useJobApplicants(
        !!selectedApplicantsJob?._id,
        selectedApplicantsJob?._id,
        { page: applicantsPage, limit: applicantLimit },
    )

    const PIPELINE_STATUSES: ApplicationStatus[] = ["applied", "under_review", "shortlisted", "interview", "hired", "rejected"];
    const handleUpdateApplicationStatus = async (applicationId: string, status: ApplicationStatus) => {
        try {
            await axiosPatch(`jobs/applications/${applicationId}/status`, { status }, true);
            toast.success("Applicant status updated");
            refetchApplicants();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to update status");
        }
    };
    const totalPages = jobsData?.meta?.totalPages || 1;
    const applicantsTotalPages = applicantsData?.meta?.totalPages || 1;

    const getPageNumbers = () => {
        const pages = [];
        for (let i = 1; i <= totalPages; i++) {
            pages.push(i);
        }
        return pages;
    };

    const getApplicantPageNumbers = () => {
        const pages = [];
        for (let i = 1; i <= applicantsTotalPages; i++) {
            pages.push(i);
        }
        return pages;
    };

    useEffect(() => {
        setApplicantsPage(1)
    }, [selectedApplicantsJob?._id])

    const rangeRegex = /^\d*\s?-?\s?\d*$/;

    const handleSubmit = async (e: React.FormEvent) => {
        setIsSubmitting(true)
        try {
            e.preventDefault();
            const salary = currentJob.salary_range ? formatNairaRange(currentJob.salary_range) ?? currentJob.salary_range : '';
            if (currentJob._id) {
                await axiosPatch(`jobs/${currentJob._id}`, { ...currentJob, salary_range: salary }, true)
                toast.success("Job saved")
            } else {
                const saved = await axiosPost("jobs", { ...currentJob, salary_range: salary }, true)
                toast.success("Job posted")
                // A new job wants telling people about, so its ad opens next.
                const department = departmentsData?.find((d) => d._id === currentJob.department) ?? currentJob.department;
                setAdJob({ ...currentJob, _id: saved?._id ?? saved?.data?._id, department, salary_range: salary } as IJob);
            }
            refetchJobs()
            setIsEditing(false);
            setCurrentJob({});
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to save job posting")
        } finally {
            setIsSubmitting(false)
        }

    };

    const deleteJob = async (job: IJob) => {
        if (!job._id || !(await confirm({ title: "Delete this job?", body: `${job.job_title} comes off the job board for good. This cannot be undone.`, yes: "Delete the job" }))) return;
        try {
            await axiosDelete(`jobs/${job._id}`, true)
            toast.success("Job deleted")
            refetchJobs()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The job was not deleted. Try again.")
        }
    };


    const formatNairaRange = (range: string) => {
        if (!rangeRegex.test(range)) return;
        const [min, max] = range.split("-").map(v => Number(v.trim()));

        const format = (n: number) =>
            `₦${(n / 1000).toFixed(0)}k`;

        return max ? `${format(min)} - ${format(max)}` : format(min);
    };

    const normalizeSalaryInput = (value: string): string => {
        // Split by hyphen
        const parts = value?.split("-").map(part => part.trim());

        const convert = (v: string) => {
            // Remove currency symbols
            v = v.replace(/[₦$,]/g, "").toLowerCase();

            let multiplier = 1;

            if (v.endsWith("k")) {
                multiplier = 1000;
                v = v.slice(0, -1);
            } else if (v.endsWith("m")) {
                multiplier = 1000000;
                v = v.slice(0, -1);
            }

            const num = parseFloat(v);

            if (isNaN(num)) return "";

            return Math.round(num * multiplier).toString();
        };

        // Convert each side
        const normalizedParts = parts?.map(convert)?.filter(Boolean);

        return normalizedParts?.join(" - ");
    };

    const handleToggleActive = async (job: IJob) => {
        try {
            await axiosPatch(`jobs/${job._id}`, { is_active: !job.is_active }, true);
            toast.success(`${job.job_title} is now ${!job.is_active ? 'open' : 'closed'}`);
            refetchJobs();
        } catch (error) {
            console.log(error);
            if (error instanceof Error) toast.error(error.message);
            toast.error('Failed to update job status');
        }
    };

    const handleCopyFrontendUrl = async (job: IJob) => {
        if (!job._id) {
            toast.error("Unable to copy URL for this job");
            return;
        }

        try {
            await navigator.clipboard.writeText(jobLink(job._id));
            toast.success("Link copied");
        } catch (error) {
            console.log(error);
            toast.error("The link was not copied. Try again.");
        }
    };

    return (
        <div className="space-y-6">
            <PageHead icon="jobs" label="Hiring" title="Jobs."
                action={!isEditing && <Button onClick={startNew}><Plus className="w-4 h-4" /> Post a job</Button>}>
                Post a job, follow its applicants, close it when it is filled.
            </PageHead>

            {isEditing ? (
                <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] items-start">
                <Card>
                    <CardHeader>
                        <CardTitle>{currentJob._id ? 'Edit the job.' : 'Post a job.'}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Job title</Label>
                                    <Input
                                        value={currentJob.job_title || ''}
                                        onChange={e => setCurrentJob({ ...currentJob, job_title: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Department</Label>
                                    <Dropdown
                                        label="Department"
                                        placeholder="Choose a department"
                                        value={currentJob.department ? String(currentJob.department) : ''}
                                        onChange={(department) => setCurrentJob({ ...currentJob, department })}
                                        options={(departmentsData ?? []).map((d) => ({ value: d._id, label: d.department_name }))}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="job-employer">Employer</Label>
                                <Input
                                    id="job-employer"
                                    value={currentJob.employer_name || ''}
                                    onChange={e => setCurrentJob({ ...currentJob, employer_name: e.target.value })}
                                    aria-describedby="job-employer-hint"
                                />
                                <p id="job-employer-hint" className="text-sm text-muted-foreground">Shown on the listing and the job ad. Leave it empty and the ad says "Our client is hiring".</p>
                            </div>

                            <IconPicker job={{ ...currentJob, department: departmentsData?.find((d) => d._id === currentJob.department) ?? currentJob.department }} onPick={(icon) => setCurrentJob({ ...currentJob, icon })} />

                            <div className="space-y-2">
                                <Label>Description</Label>
                                <Textarea
                                    value={currentJob.job_description || ''}
                                    onChange={e => setCurrentJob({ ...currentJob, job_description: e.target.value })}
                                    required
                                    className="min-h-[100px]"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Requirements</Label>
                                <Textarea
                                    value={currentJob.requirements || ''}
                                    onChange={e => setCurrentJob({ ...currentJob, requirements: e.target.value })}
                                    className="min-h-[100px]"
                                    placeholder="One requirement to a line"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Location</Label>
                                    <Input
                                        value={currentJob.location || ''}
                                        onChange={e => setCurrentJob({ ...currentJob, location: e.target.value })}
                                        placeholder="e.g. Lagos, or Remote"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Salary range (₦)</Label>
                                    <Input
                                        value={(currentJob.salary_range && !rangeRegex.test(currentJob.salary_range)) ? normalizeSalaryInput(currentJob.salary_range) : currentJob.salary_range || ''}
                                        onChange={(e) => {
                                            const value = e.target.value;

                                            // Allow only numeric range format while typing
                                            if (!rangeRegex.test(value)) return;

                                            setCurrentJob({
                                                ...currentJob,
                                                salary_range: value
                                            });
                                        }}
                                        placeholder="e.g. 80000 - 120000"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-4">
                                <Button type="button" variant="outline" onClick={() => setIsEditing(false)} disabled={isSubmitting}>Cancel</Button>
                                <Button type="submit" disabled={isSubmitting}>Save the job</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
                <JobAdPreview job={{ ...currentJob, department: departmentsData?.find((d) => d._id === currentJob.department) ?? currentJob.department }} salary={currentJob.salary_range ? formatNairaRange(currentJob.salary_range) : undefined} />
                </div>
            ) : (
              <>
                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
                    <StatCard title="Applicants" value={jobStats?.total_applicants ?? 0} description="Across all jobs" plate />
                    <StatCard title="All jobs" value={jobStats?.total ?? 0} description="On record" />
                    <StatCard title="Open" value={jobStats?.active ?? 0} description="Taking applications" />
                    <StatCard title="Closed" value={jobStats?.inactive ?? 0} description="Not on the job board" />
                </div>

                {/* Toolbar */}
                <FilterPanel
                    list="jobs"
                    start={(
                        <div className="relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input className="pl-9" aria-label="Search jobs" placeholder="Search by title" value={search} onChange={(e) => setSearch(e.target.value)} />
                        </div>
                    )}
                    end={<ViewToggle view={view} onChange={setView} />}
                    applied={[
                        departmentsData?.find((d) => d._id === departmentFilter)?.department_name ?? '',
                        statusFilter === 'all' ? '' : statusFilter === 'active' ? 'Open' : 'Closed',
                    ].filter(Boolean)}
                    onClear={clearFilters}
                >
                    <label className="wv-filters__field"><span>Department</span>
                        <Dropdown value={departmentFilter} onChange={setDepartmentFilter}
                            options={[{ value: '', label: 'All departments' }, ...(departmentsData ?? []).map((d) => ({ value: d._id, label: d.department_name }))]} />
                    </label>
                    <FilterChips label="Standing" value={statusFilter} onChange={setStatusFilter}
                        options={[{ value: 'all', label: 'All' }, { value: 'active', label: 'Open' }, { value: 'inactive', label: 'Closed' }]} />
                </FilterPanel>

                {jobsLoading ? (view === "table" ? <LoadingTable label="Loading jobs" /> : <LoadingCards count={4} className="grid grid-cols-1 xl:grid-cols-2 gap-6" label="Loading jobs" />) : visibleJobs.length === 0 ? (
                    <EmptyState figure={hasFilters ? "searching" : "jobs"} title={hasFilters ? "No jobs match." : "No jobs posted yet."}
                        action={hasFilters
                            ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
                            : <Button variant="outline" onClick={startNew}>Post a job</Button>}>
                        {hasFilters ? "Try another title or department." : "A job you post goes on the job board with its department's test."}
                    </EmptyState>
                ) : view === 'table' ? (
                    <DataTable
                        label="Jobs"
                        rows={visibleJobs as IJob[]}
                        rowKey={(job) => job._id!}
                        minWidth={900}
                        columns={[
                            { key: 'job', head: 'Job', cell: (job) => <JobName job={job} /> },
                            { key: 'location', head: 'Location', cell: (job) => job.location || '—' },
                            { key: 'salary', head: 'Salary', cell: (job) => <span className="whitespace-nowrap tabular-nums">{job.salary_range || '—'}</span> },
                            { key: 'applicants', head: 'Applicants', num: true, cell: (job) => job.application_count ?? 0 },
                            { key: 'standing', head: 'Standing', cell: (job) => <OpenSwitch job={job} onToggle={handleToggleActive} /> },
                            { key: 'actions', head: 'Actions', actions: true, cell: (job) => (
                                <JobActions job={job} onApplicants={setSelectedApplicantsJob} onAd={setAdJob} onCopy={handleCopyFrontendUrl} onEdit={startEdit} onDelete={deleteJob} />
                            ) },
                        ]}
                        foot={<span>{visibleJobs.length} of {jobsData?.meta?.total ?? visibleJobs.length} jobs</span>}
                    />
                ) : (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        {(visibleJobs as IJob[]).map((job) => (
                            <article key={job._id} className="rounded-card bg-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col">
                                <div className="flex items-start justify-between gap-3">
                                    <JobName job={job} />
                                    <OpenSwitch job={job} onToggle={handleToggleActive} />
                                </div>
                                <p className="text-foreground-secondary line-clamp-2 mt-4">{job.job_description}</p>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-4">
                                    {job.location && <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {job.location}</span>}
                                    {job.salary_range && <span className="tabular-nums">{job.salary_range}</span>}
                                </div>
                                <dl className="grid grid-cols-3 gap-3 mt-4 mb-5 border-y border-border py-4">
                                    {([['Applicants', job.application_count], ['Shortlisted', job.applicant_stats?.shortlisted], ['Hired', job.applicant_stats?.hired]] as const).map(([k, v]) => (
                                        <div key={k}>
                                            <dt className="text-sm text-muted-foreground">{k}</dt>
                                            <dd className="font-display font-extrabold text-h4 tracking-display tabular-nums mt-1">{v ?? 0}</dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="mt-auto flex flex-wrap gap-2">
                                    <JobActions job={job} onApplicants={setSelectedApplicantsJob} onAd={setAdJob} onCopy={handleCopyFrontendUrl} onEdit={startEdit} onDelete={deleteJob} wide />
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <Pagination className="mt-6">
                            <PaginationPrevious
                                onClick={() => setPage((p) => Math.max(1, p - 1))}

                                disabled={!!(page === 1)}
                            />
                            <PaginationContent>
                                {getPageNumbers().map((num) => (
                                    <PaginationItem key={num}>
                                        <PaginationLink
                                            isActive={num === page}
                                            onClick={() => setPage(num)}
                                        >
                                            {num}
                                        </PaginationLink>
                                    </PaginationItem>
                                ))}
                            </PaginationContent>
                            <PaginationNext
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page === totalPages}
                            />
                        </Pagination>
                    )}

              </>
            )}

            {selectedApplicantsJob?._id && (
                <Dialog open onOpenChange={(open) => !open && setSelectedApplicantsJob(null)}>
                    <DialogContent className="sm:max-w-4xl max-h-[90dvh] overflow-y-auto rounded-card bg-card gap-5">
                        <div className="pr-8">
                            <DialogTitle className="font-display font-extrabold text-h3 tracking-display">Applicants.</DialogTitle>
                            <DialogDescription className="mt-1">
                                {applicantsData?.meta?.total ?? selectedApplicantsJob.application_count ?? 0} for {selectedApplicantsJob.job_title}
                            </DialogDescription>
                        </div>
                        {applicantsLoading ? <LoadingTable rows={3} label="Loading applicants" /> : !applicantsData?.data?.length ? (
                            <EmptyState figure="empty" title="Nobody has applied yet.">Copy the job's link or make an ad to tell people about it.</EmptyState>
                        ) : (
                            <ul className="divide-y divide-border border-y border-border">
                                {applicantsData.data.map((application) => {
                                    const who = application.applicant;
                                    const forJob = { _id: selectedApplicantsJob._id!, job_title: selectedApplicantsJob.job_title, employer_name: selectedApplicantsJob.employer_name };
                                    const invite = () => setHiring({ step: 'invite', candidate: who, job: forJob });
                                    const open = (start: RecordPane) => setRecord({ of: { ...who, job: forJob }, start });
                                    return (
                                        <li key={application._id} className="py-5 flex flex-col lg:flex-row lg:items-center gap-4">
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-3 flex-wrap">
                                                    <h4 className="font-semibold">{who.full_name}</h4>
                                                    {application.is_certified ? <Badge variant="success">Certified</Badge> : <Badge variant="outline">Not certified</Badge>}
                                                </div>
                                                <p className="text-sm text-muted-foreground mt-1 break-words">{[who.email, who.phone].filter(Boolean).join(", ")}</p>
                                                <p className="text-sm text-muted-foreground">Applied {formatDate(application.createdAt)}</p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Dropdown
                                                    className="w-44!"
                                                    label={`Stage for ${who.full_name}`}
                                                    value={application.status ?? 'applied'}
                                                    onChange={(v) => (v === 'interview' ? invite() : v === 'hired' ? setHiring({ step: 'hire', candidate: who, job: forJob }) : handleUpdateApplicationStatus(application._id, v))}
                                                    options={PIPELINE_STATUSES.map((v) => ({ value: v, label: STAGE[v], hint: v === 'interview' ? 'Opens the invitation' : v === 'hired' ? 'Opens their employee record' : undefined }))}
                                                />
                                                {who.cv?.filename && <Button variant="outline" onClick={() => open("cv")}><FileText className="w-4 h-4" /> Open CV</Button>}
                                                <Button variant="outline" onClick={() => open("analysis")}>View record</Button>
                                                <Button variant="outline" size="icon" aria-label={`Invite ${who.full_name}`} title="Invite" onClick={invite}><Send className="w-4 h-4" /></Button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        {applicantsTotalPages > 1 && (
                            <Pagination>
                                <PaginationPrevious onClick={() => setApplicantsPage((p) => Math.max(1, p - 1))} disabled={applicantsPage === 1} />
                                <PaginationContent>
                                    {getApplicantPageNumbers().map((num) => (
                                        <PaginationItem key={num}>
                                            <PaginationLink isActive={num === applicantsPage} onClick={() => setApplicantsPage(num)}>{num}</PaginationLink>
                                        </PaginationItem>
                                    ))}
                                </PaginationContent>
                                <PaginationNext onClick={() => setApplicantsPage((p) => Math.min(applicantsTotalPages, p + 1))} disabled={applicantsPage === applicantsTotalPages} />
                            </Pagination>
                        )}
                    </DialogContent>
                </Dialog>
            )}

            {hiring && <HiringFlow start={hiring} onClose={() => setHiring(null)} />}
            {record && <CandidateRecord of={record.of} start={record.start} onClose={() => setRecord(null)} />}
            {adJob && <JobAdDialog job={adJob} onClose={() => setAdJob(null)} />}
        </div>
    );
};

const JobName = ({ job }: { job: IJob }) => {
    const dept = (job.department as Department)?.department_name;
    return (
        <div className="flex items-start gap-3 min-w-0">
            <FlatIcon name={jobIcon(job)} className="w-10 h-10" />
            <div className="min-w-0">
                <h3 className="font-semibold text-foreground leading-tight">{job.job_title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{[job.employer_name, dept].filter(Boolean).join(", ")}</p>
            </div>
        </div>
    );
};

const OpenSwitch = ({ job, onToggle }: { job: IJob; onToggle: (job: IJob) => void }) => (
    <label className="flex items-center gap-2 shrink-0 cursor-pointer">
        <span className="text-sm font-semibold text-foreground-secondary w-13 text-right">{job.is_active ? 'Open' : 'Closed'}</span>
        <Switch checked={!!job.is_active} onCheckedChange={() => onToggle(job)} aria-label={`${job.job_title} is open`} />
    </label>
);

const JobActions = ({ job, onApplicants, onCopy, onEdit, onDelete, onAd, wide }: {
    job: IJob;
    onApplicants: (job: IJob) => void;
    onCopy: (job: IJob) => void;
    onEdit: (job: IJob) => void;
    onDelete: (job: IJob) => void;
    onAd: (job: IJob) => void;
    wide?: boolean;
}) => {
    return (
        <>
            <Button variant="outline" size={wide ? 'default' : 'sm'} className={wide ? 'flex-1' : ''} onClick={() => onApplicants(job)}>View applicants</Button>
            <Tip text="Copy the link"><Button variant="outline" size="icon" className={wide ? 'size-11' : 'size-9'} aria-label={`Copy the link to ${job.job_title}`} onClick={() => onCopy(job)}><Copy className="w-4 h-4" /></Button></Tip>
            <ActionMenu
                className={wide ? "wv-more" : "wv-more wv-more--small"}
                label={`More for ${job.job_title}`}
                actions={[
                    { label: "Make a job ad", icon: "image", hint: "A picture and a caption to post", onSelect: () => onAd(job) },
                    { label: "Edit the job", icon: "edit", onSelect: () => onEdit(job) },
                    { label: "Delete the job", icon: "delete", apart: true, onSelect: () => onDelete(job) },
                ]}
            />
        </>
    );
};

const STAGE: Record<ApplicationStatus, string> = {
    applied: "Applied", under_review: "Under review", shortlisted: "Shortlisted", interview: "Interview", hired: "Hired", rejected: "Not taken on",
};

/** The illustrated icons a listing can wear. One is suggested from the title. */
const IconPicker = ({ job, onPick }: { job: Partial<IJob>; onPick: (icon: string) => void }) => {
    const suggested = jobIcon({ ...job, icon: undefined });
    const chosen = job.icon ?? suggested;
    return (
        <fieldset>
            <legend className="font-semibold text-sm">Icon</legend>
            <p className="text-sm text-muted-foreground mt-1">{job.icon ? "Chosen for this listing." : "Suggested from the title. Pick another if it does not fit."}</p>
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                {JOB_ICONS.map((i) => (
                    <button key={i.name} type="button" aria-pressed={chosen === i.name} onClick={() => onPick(i.name)} className="wv-pick">
                        <FlatIcon name={i.name} className="w-10 h-10" />
                        <span>{i.label}</span>
                    </button>
                ))}
            </div>
        </fieldset>
    );
};

/** The job ad as it will be drawn, beside the form that writes it. */
const JobAdPreview = ({ job, salary }: { job: Partial<IJob>; salary?: string }) => {
    const { words, design } = adFromJob({ ...job, salary_range: salary ?? job.salary_range });
    return (
        <aside className="hidden xl:block sticky top-6 space-y-3" aria-label="Job ad preview">
            <p className="wv-label">The job ad</p>
            <JobAdCanvas words={words} design={design} className="w-full" />
            <p className="text-sm text-muted-foreground">Drawn from this form. You can change the layout and size once the job is posted.</p>
        </aside>
    );
};

export default JobsModule
