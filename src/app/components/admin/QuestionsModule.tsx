import { useConfirm } from "../brand/Confirm";
import {useState, useRef, useMemo} from "react"
import * as XLSX from 'xlsx';
import { Badge } from '../ui/badge';
import { AlertCircle, ArrowLeft, CheckCircle, Clock, Edit2, FileSpreadsheet, Plus, Trash2, Upload, X } from "../brand/icons";
import { FlatIcon, departmentIcon } from "../brand/icons";
import { DataTable } from "../brand/DataTable";
import { EmptyState } from "../brand/EmptyState";
import { LoadingCards } from "../brand/Loader";
import { PageHead } from "../brand/PageHead";
import { ViewToggle, useViewMode } from "../brand/ViewToggle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {useDepartmentQuestions, useQuestionBank } from '../../hooks/useQuestionQueries';

import type { QBank} from '../../hooks/useQuestionQueries';
import { useDepartments, useSkills } from '../../hooks/useSettings';
import type { Question } from '../../interface/question.interface';
import type { Department, Skill } from '../../interface/settings.interface';
import { QuestionWriter } from './QuestionWriter';
import { ImportPreview } from './ImportPreview';
import { axiosDelete, axiosPost } from '../../lib/api';
import { toast } from 'react-toastify';
import { useAdminPermissions } from '../../lib/adminLevel';
import { QuestionStatsPanel } from './QuestionStatsPanel';
import { AiQuestionDrafts } from './AiQuestionDrafts';
import { isOn } from '../../lib/features';
import { Assist } from '../brand/icons';
import ExcelJS from "exceljs";


const QuestionsModule = () => {
  const [selectedDept, setSelectedDept] = useState<QBank | null>(null);
  const { canManageQuestionBank: canEdit } = useAdminPermissions();
  const {data : questionsData,isLoading : questionDeptLoading,refetch : refetchQBank} = useQuestionBank()
  const {data : skillsData} = useSkills();
  const {data : departmentsData} = useDepartments();
  const {data : departmentQuestions,refetch : refetchDeptQ} = useDepartmentQuestions(selectedDept?.department_id || "")
  const [view, setView] = useViewMode("question-bank");
  const [listView, setListView] = useViewMode("questions");
  // The question being written: "new", or the one being edited.
  const [writing, setWriting] = useState<Question | "new" | null>(null);
  // Spec 7 S5: the AI question-draft panel for the open department.
  const [drafting, setDrafting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importedQuestions, setImportedQuestions] = useState<Question[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [isSubmittingImport, setIsSubmittingImport] = useState(false)

  const departmentMap = useMemo(() => {
    if (!departmentsData) return new Map<string, string>();

    return new Map(
      departmentsData.map(d => [d.department_name, d._id])
    );
  }, [departmentsData]);

  const skillMap = useMemo(() => {
    if (!skillsData) return new Map<string, string>();

    return new Map(
      skillsData.map(s => [s.skill_name, s._id])
    );
  }, [skillsData]);



  const refreshData = () => {
    // refetch() ignores "enabled", so with no department open it would ask for questions/department/ and get a 404.
    if (selectedDept?.department_id) refetchDeptQ()
    refetchQBank()
  };

  const confirm = useConfirm();
  const handleDelete = async(id: string) => {
    if (!(await confirm({ title: "Delete this question?", body: "It comes out of the test for good. Results already given are not changed.", yes: "Delete the question" }))) return;
    try {
      await axiosDelete(`questions/${id}`,true)
      toast.success("Question deleted.")
      refreshData();
    } catch (error) {
      console.log(error)
      toast.error("The question was not deleted. Try again.")
    }
    
  };

  // --- File Import Logic ---

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportStatus("Processing file...");
    
    try {

      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        await processExcelFile(file, selectedDept?.department_id);
        
      }else {
        setImportStatus("Error: Unsupported file type. Please use .xlsx or .docx");
      }
    } catch (err) {
      console.error(err);
      setImportStatus("Error parsing file. Please check the format.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const processExcelFile = (file: File, defaultDept?: string) => {
    return new Promise<void>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet);
          const parsedQuestions: Question[] = [];

          let count = 0;
          jsonData.forEach((row) => {
            const scenario = row['Scenario'] || row['scenario'];
            const qText = row['Question'] || row['question'];
            
            const deptName = row['Department'] || row['department'];
            const skillName = row['Skill'] || row['skill'];

            const departmentId = departmentMap.get(deptName);
            const skillId = skillMap.get(skillName);
            const time = parseInt(row['Time Limit'] || row['TimeLimit'] || row['time'] || '30');

            if (skillId && scenario && qText) {
              const options = [
                row['Option 1'] || row['option1'] || '',
                row['Option 2'] || row['option2'] || '',
                row['Option 3'] || row['option3'] || '',
                row['Option 4'] || row['option4'] || ''
              ].filter(o => o !== '').map(o => ({ content: o }));

              let correctIndex = 0;
              const ansRaw = row['Answer'] || row['answer'] || row['Correct'] || row['correct'];
              
              if (typeof ansRaw === 'number') {
                correctIndex = ansRaw - 1;
              } else if (typeof ansRaw === 'string') {
                const lowerAns = ansRaw.toLowerCase().trim();
                if (['a', '1'].includes(lowerAns)) correctIndex = 0;
                else if (['b', '2'].includes(lowerAns)) correctIndex = 1;
                else if (['c', '3'].includes(lowerAns)) correctIndex = 2;
                else if (['d', '4'].includes(lowerAns)) correctIndex = 3;
              }

              if (options.length >= 2) {
                 const q: Question = {
                   skill_category: skillId ,
                   scenario: scenario,
                   question_text: qText,
                   options: options,
                   correct_option_index : Math.max(0, Math.min(correctIndex, options.length - 1)),
                   department: departmentId || departmentsData?.[0]?._id || defaultDept!,
                   time_seconds: time || 30,
                 };
                 parsedQuestions.push(q);
                 count++;
              }
            }
          });
          console.log(parsedQuestions)
          setImportedQuestions(parsedQuestions);
          setShowPreview(true);
          
          // refreshData();
          setImportStatus(`Success: Imported ${count} questions from Excel.`);
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsArrayBuffer(file);
    });
  };

  // const processWordFile = async (file: File, defaultDept?: string) => {
  //   return new Promise<void>((resolve, reject) => {
  //     const reader = new FileReader();
  //     reader.onload = async (e) => {
  //       try {
  //         const arrayBuffer = e.target?.result as ArrayBuffer;
  //         const result = await mammoth.extractRawText({ arrayBuffer });
  //         const text = result.value;
          
  //         const lines = text.split('\n').map(l => l.trim()).filter(l => l);
          
  //         const getBaseQuestion = () => ({ 
  //            options: [], 
  //            department: (defaultDept && defaultDept !== 'General') ? defaultDept as Department : undefined,
  //            timeLimit: 30
  //         });
          
  //         let currentQ: Partial<Question> = getBaseQuestion();
  //         let count = 0;
          
  //         for (let i = 0; i < lines.length; i++) {
  //           const line = lines[i];
            
  //           if (line.toLowerCase().startsWith('skill:')) {
  //              if (currentQ.skill_category && currentQ.question_text) {
  //                count++;
  //                currentQ = getBaseQuestion();
  //              }
  //              currentQ.skill_category = line.substring(6).trim();
  //           } else if (line.toLowerCase().startsWith('department:')) {
  //              const d = line.substring(11).trim();
  //              if (departments.includes(d)) {
  //                currentQ.department = d as Department;
  //              }
  //           } else if (line.toLowerCase().startsWith('time:')) {
  //               const t = parseInt(line.substring(5).trim());
  //               if (!isNaN(t)) currentQ.time_seconds = t;
  //           } else if (line.toLowerCase().startsWith('scenario:')) {
  //              currentQ.scenario = line.substring(9).trim();
  //           } else if (line.toLowerCase().startsWith('question:')) {
  //              currentQ.question_text = line.substring(9).trim();
  //           } else if (new RegExp("^[a-d]\\)", "i").test(line) || new RegExp("^[1-4]\\)").test(line)) {
  //              const optText = line.substring(2).trim();
  //              currentQ.options = [...(currentQ.options || []), optText];
  //           } else if (line.toLowerCase().startsWith('answer:')) {
  //              const ans = line.substring(7).trim().toLowerCase();
  //              let idx = 0;
  //              if (ans === 'b' || ans === '2') idx = 1;
  //              if (ans === 'c' || ans === '3') idx = 2;
  //              if (ans === 'd' || ans === '4') idx = 3;
  //              currentQ.correct_option_index = idx;
  //           }
  //         }
  //         if (currentQ.skill_category && currentQ.question_text) {
  //           //  saveParsedQuestion(currentQ);
  //            count++;
  //         }

  //         refreshData();
  //         setImportStatus(`Success: Imported ${count} questions from Word.`);
  //         resolve();
  //       } catch (err) {
  //         reject(err);
  //       }
  //     };
  //     reader.readAsArrayBuffer(file);
  //   });
  // };

  // const saveParsedQuestion = (q: Partial<Question>) => {
  //    if (!q.skill || !q.questionText || !q.options || q.options.length < 2) return;
  //    const finalQ: Question = {
  //      id: `imp-doc-${Date.now()}-${Math.random()}`,
  //      skill: q.skill as Skill,
  //      scenario: q.scenario || "Scenario from document",
  //      questionText: q.questionText,
  //      options: q.options,
  //      correctOptionIndex: q.correctOptionIndex || 0,
  //      explanation: "Imported from Word Doc",
  //      department: q.department,
  //      timeLimit: q.timeLimit || 30,
  //      isPreset: true
  //    };
  //    addPresetQuestion(finalQ);
  // };


  // const downloadTemplate = () => {
  //   const headers = ["Department", "Skill", "Scenario", "Question", "Option 1", "Option 2", "Option 3", "Option 4", "Correct", "Explanation", "Time Limit"];
  //   const sampleRow = ["Sales", "Trust", "Client issue scenario...", "What to do?", "Act", "Decline", "Ignore", "Consult", 2, "Reasoning...", 45];
  //   const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  //   const wb = XLSX.utils.book_new();
  //   XLSX.utils.book_append_sheet(wb, ws, "Questions Template");
  //   XLSX.writeFile(wb, "Workervet_Question_Template.xlsx");
  // };

  // const downloadTemplate = (
  //   departments: Department[] = [],
  //   skills: Skill[] = []
  // ) => {
  //   const headers = [
  // "Department",
  // "Skill",
  // "Scenario",
  // "Question",
  // "Option 1",
  // "Option 2",
  // "Option 3",
  // "Option 4",
  // "Correct",
  // "Explanation",
  // "Time Limit"
  //   ];

  //   const sampleRow = [
  //     departments[0]?.department_name || "",
  //     skills[0]?.skill_name || "",
  // "Client issue scenario...",
  // "What should the employee do?",
  // "Act",
  // "Decline",
  // "Ignore",
  // "Consult",
  //     2,
  // "Reasoning...",
  //     45
  //   ];

  //   const mainWs = XLSX.utils.aoa_to_sheet([headers, sampleRow]);

  //   const deptSheetData = [
  //     ["Department ID", "Department Name"],
  //     ...departments.map(d => [d._id, d.department_name])
  //   ];
  //   const deptWs = XLSX.utils.aoa_to_sheet(deptSheetData);

  //   const skillSheetData = [
  //     ["Skill ID", "Skill Name"],
  //     ...skills.map(s => [s._id, s.skill_name])
  //   ];
  //   const skillWs = XLSX.utils.aoa_to_sheet(skillSheetData);

  //   const deptRange = `Departments!$B$2:$B$${departments.length + 1}`;
  //   const skillRange = `Skills!$B$2:$B$${skills.length + 1}`;

  //   mainWs["!dataValidation"] = [
  //     {
  //       type: "list",
  //       allowBlank: true,
  //       sqref: "A2:A1000",
  //       formulas: [deptRange]
  //     },
  //     {
  //       type: "list",
  //       allowBlank: true,
  //       sqref: "B2:B1000", 
  //       formulas: [skillRange]
  //     }
  //   ];

  //   // ======================
  //   // Workbook
  //   // ======================
  //   const wb = XLSX.utils.book_new();
  //   XLSX.utils.book_append_sheet(wb, mainWs, "Questions Template");
  //   XLSX.utils.book_append_sheet(wb, deptWs, "Departments");
  //   XLSX.utils.book_append_sheet(wb, skillWs, "Skills");

  //   XLSX.writeFile(wb, "Workervet_Question_Template.xlsx");
  // };


  const downloadTemplate = async (
    departments: Department[] = [],
    skills: Skill[] = []
  ) => {
    const workbook = new ExcelJS.Workbook();

    const sheet = workbook.addWorksheet("Questions Template");
    const deptSheet = workbook.addWorksheet("Departments");
    const skillSheet = workbook.addWorksheet("Skills");

    sheet.addRow([
 "Department",
 "Skill",
 "Scenario",
 "Question",
 "Option 1",
 "Option 2",
 "Option 3",
 "Option 4",
 "Correct",
 "Explanation",
 "Time Limit"
    ]);

    deptSheet.addRow(["Department ID", "Department Name"]);
    departments.forEach(d =>
      deptSheet.addRow([d._id, d.department_name])
    );

    skillSheet.addRow(["Skill ID", "Skill Name"]);
    skills.forEach(s =>
      skillSheet.addRow([s._id, s.skill_name])
    );

    const deptRange = `Departments!$B$2:$B$${departments.length + 1}`;
    const skillRange = `Skills!$B$2:$B$${skills.length + 1}`;

    for (let i = 2; i <= 1000; i++) {
      sheet.getCell(`A${i}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [deptRange]
      };

      sheet.getCell(`B${i}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [skillRange]
      };
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Workervet_Question_Template.xlsx";
    link.click();
  };

  // --- Render Views ---

  if(showPreview){
    return(
      <ImportPreview
        initialQuestions={importedQuestions}
        skillsData={skillsData!}
        isSubmittingImport={isSubmittingImport}
        departmentsData={departmentsData!}
        onCancel={() => setShowPreview(false)}
        onSubmitAll={async(finalQuestions) => {
          setIsSubmittingImport(true)
          try {
            await axiosPost('questions/bulk', finalQuestions,true )
            toast.success("Questions added to the bank.")
            refreshData();
            setShowPreview(false)
          } catch (error) {
            console.log(error)
            if(error instanceof Error)
            toast.error(error.message)
            else toast.error("The questions were not added. Try again.")
          }finally{
            setIsSubmittingImport(false)
          }
          // API call here
          // submitBulkQuestions(finalQuestions);
    }}
  />
    )
  }

  if (writing) {
    return (
      <QuestionWriter
        question={writing === "new" ? undefined : writing}
        department={selectedDept?.department_id}
        departments={departmentsData ?? []}
        skills={skillsData ?? []}
        onClose={() => setWriting(null)}
        onSaved={refreshData}
      />
    );
  }

  if (!selectedDept) {
    // Overview Mode: Grid of Departments
    return (
      <div className="space-y-6">
        <PageHead icon="test" label="Hiring" title="Question bank."
          action={canEdit &&
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" aria-expanded={isImporting} onClick={() => setIsImporting(!isImporting)}>
                {isImporting ? <X className="w-4 h-4" /> : <Upload className="w-4 h-4" />} {isImporting ? "Close" : "Import questions"}
              </Button>
              <Button onClick={() => setWriting("new")}><Plus className="w-4 h-4" /> Write a question</Button>
            </div>
          }>
          The scenarios each department is tested on.{!canEdit && " Only owners can change them."}
        </PageHead>

        {isImporting && canEdit && (
          <Card className="border-border bg-background mb-6">
            <CardHeader className="pb-3 flex flex-row items-start justify-between">
               <div>
                 <CardTitle>Import questions.</CardTitle>
                 <CardDescription>Upload Excel (.xlsx) file with mixed department questions.</CardDescription>
               </div>
               <div className="flex gap-2">
                 <Button variant="outline" size="sm" onClick={()=>downloadTemplate(departmentsData, skillsData)} className="gap-2">
                   <FileSpreadsheet className="w-4 h-4" /> Download the template
                 </Button>
                 <Button variant="ghost" size="sm" onClick={() => setIsImporting(false)} className="text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                 </Button>
               </div>
            </CardHeader>
            <CardContent>
               <div className="flex flex-col gap-4">
                 <div className="p-8 border-2 border-dashed border-border-strong rounded-lg bg-white flex flex-col items-center justify-center gap-3 text-left hover:bg-background transition-colors relative">
                    <Input 
                      type="file" 
                      ref={fileInputRef}
                      accept=".xlsx,.xls" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={handleFileUpload}
                    />
                    <div className="bg-accent p-3 rounded-full">
                       <Upload className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">Click to upload or drag and drop</p>
                      <p className="text-xs text-muted-foreground mt-1">Supports .xlsx</p>
                    </div>
                 </div>
  
                 {importStatus && (
                   <div className={`text-sm p-3 rounded-md flex items-center gap-2 ${importStatus.startsWith('Error') ? 'bg-muted text-destructive border border-border' : 'bg-muted text-(--wv-status-passed) border border-border'}`}>
                      {importStatus.startsWith('Error') ? <AlertCircle className="w-4 h-4"/> : <CheckCircle className="w-4 h-4"/>}
                      {importStatus}
                   </div>
                 )}
                 {/* <div className="text-xs text-muted-foreground text-left bg-white p-3 rounded border border-border">
                    <span className="font-semibold">Format Guide:</span> Excel: "Department", "Skill", "Scenario", "Question", "Option 1-4", "Correct", "Time Limit". Word: "Department:", "Skill:", "Time:", etc.
                 </div> */}
               </div>
            </CardContent>
          </Card>
        )}

        {questionDeptLoading ? <QuestionByDeptSkeleton /> : !questionsData?.length ? (
          <EmptyState figure="test" title="No departments yet.">Add a department in settings, then write or import its questions here.</EmptyState>
        ) : (
          <>
            <div className="wv-toolbar">
              <p className="text-foreground-secondary"><span className="font-semibold text-foreground">{questionsData.length}</span> department{questionsData.length === 1 ? "" : "s"}</p>
              <div className="wv-toolbar__end"><ViewToggle view={view} onChange={setView} /></div>
            </div>
            {view === "table" ? (
              <DataTable
                label="Departments"
                rows={questionsData}
                rowKey={(d) => d.department_id}
                minWidth={480}
                columns={[
                  { key: "department", head: "Department", cell: (d) => (
                    <span className="flex items-center gap-3 font-semibold text-foreground"><FlatIcon name={departmentIcon(d.department_name)} className="w-10 h-10" /> {d.department_name}</span>
                  ) },
                  { key: "questions", head: "Questions", num: true, cell: (d) => d.question_count },
                  { key: "ready", head: "Standing", cell: (d) => <Ready d={d} /> },
                  { key: "actions", head: "Actions", actions: true, cell: (d) => <Button size="sm" variant="outline" aria-label={`Open ${d.department_name} questions`} onClick={() => setSelectedDept(d)}>Open questions</Button> },
                ]}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {questionsData.map((d) => (
                  <article key={d.department_id} className="rounded-card bg-card shadow-resting hover:shadow-raised transition-shadow p-6 flex flex-col">
                    <div className="flex items-center gap-3">
                      <FlatIcon name={departmentIcon(d.department_name)} className="w-12 h-12" />
                      <h3 className="font-semibold text-foreground mr-auto">{d.department_name}</h3>
                      <Ready d={d} />
                    </div>
                    <p className="mt-5 mb-5 text-muted-foreground">
                      <span className="font-display font-extrabold text-h3 tracking-display tabular-nums text-foreground">{d.question_count}</span> question{d.question_count === 1 ? "" : "s"}
                    </p>
                    <Button variant="outline" className="mt-auto" aria-label={`Open ${d.department_name} questions`} onClick={() => setSelectedDept(d)}>Open questions</Button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // Detail Mode: Question List
  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" onClick={() => { setSelectedDept(null); setIsImporting(false); setDrafting(false); }} className="-ml-2 text-muted-foreground hover:text-foreground">
             <ArrowLeft className="w-4 h-4 mr-1" /> Back to departments
           </Button>
           <h1 className="font-display font-extrabold text-h2 tracking-display leading-display text-foreground">{selectedDept.department_name} questions.</h1>
           <p className="text-muted-foreground">{departmentQuestions?.questions?.length ?? 0} on record.</p>
        </div>
        {canEdit && <div className="flex items-center gap-2">
          <Button variant="outline" aria-expanded={isImporting} onClick={() => setIsImporting(!isImporting)}>
             {isImporting ? <X className="w-4 h-4 mr-2" /> : <Upload className="w-4 h-4 mr-2" />} 
             {isImporting ? 'Close' : 'Import'}
          </Button>
          <Button onClick={() => setWriting("new")}><Plus className="w-4 h-4" /> Write a question</Button>
          {isOn("aiQuestionDrafts") && (
            <Button variant="outline" aria-expanded={drafting} onClick={() => setDrafting(!drafting)}>
              {drafting ? <X className="w-4 h-4" /> : <Assist className="w-4 h-4" />} {drafting ? "Close AI drafts" : "Draft with AI"}
            </Button>
          )}
        </div>}
      </div>

      {drafting && canEdit && isOn("aiQuestionDrafts") && (
        <AiQuestionDrafts department={selectedDept.department_id} departmentName={selectedDept.department_name} skills={skillsData ?? []} onAdded={refreshData} />
      )}

      {isImporting && canEdit && (
          <Card className="border-border bg-background mb-6">
            <CardHeader className="pb-3 flex flex-row items-start justify-between">
               <div>
                 <CardTitle>Import questions to {selectedDept?.department_name}</CardTitle>
                 <CardDescription>Upload a file. Questions without a department specified will be assigned to <strong>{selectedDept?.department_name}</strong>.</CardDescription>
               </div>
               <div className="flex gap-2">
                 <Button variant="outline" size="sm" onClick={()=>downloadTemplate(departmentsData,skillsData)} className="gap-2">
                   <FileSpreadsheet className="w-4 h-4" /> Download the template
                 </Button>
                 <Button variant="ghost" size="sm" onClick={() => setIsImporting(false)} className="text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4" />
                 </Button>
               </div>
            </CardHeader>
            <CardContent>
               <div className="flex flex-col gap-4">
                 <div className="p-8 border-2 border-dashed border-border-strong rounded-lg bg-white flex flex-col items-center justify-center gap-3 text-left hover:bg-background transition-colors relative">
                    <Input 
                      type="file" 
                      ref={fileInputRef}
                      accept=".xlsx,.xls,.docx" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={handleFileUpload}
                    />
                    <div className="bg-accent p-3 rounded-full">
                       <Upload className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">Click to upload or drag and drop</p>
                      <p className="text-xs text-muted-foreground mt-1">Supports .xlsx</p>
                    </div>
                 </div>
  
                 {importStatus && (
                   <div className={`text-sm p-3 rounded-md flex items-center gap-2 ${importStatus.startsWith('Error') ? 'bg-muted text-destructive border border-border' : 'bg-muted text-(--wv-status-passed) border border-border'}`}>
                      {importStatus.startsWith('Error') ? <AlertCircle className="w-4 h-4"/> : <CheckCircle className="w-4 h-4"/>}
                      {importStatus}
                   </div>
                 )}
               </div>
            </CardContent>
          </Card>
      )}

      {!departmentQuestions?.questions?.length ? (
        <EmptyState figure="test" title="No questions yet." action={canEdit && <Button variant="outline" onClick={() => setWriting("new")}>Write a question</Button>}>{canEdit ? "Write the first one, or import a sheet of them." : "An owner can add them."}</EmptyState>
      ) : (
        <>
          <QuestionStatsPanel departmentId={selectedDept.department_id} questions={departmentQuestions?.questions} />
          <div className="flex justify-end"><ViewToggle view={listView} onChange={setListView} /></div>
          {listView === "table" ? (
            <DataTable
              label={`${selectedDept.department_name} questions`}
              rows={departmentQuestions.questions}
              rowKey={(q) => q._id!}
              minWidth={820}
              columns={[
                { key: "question", head: "Question", cell: (q) => <p className="text-foreground max-w-prose">{q.question_text}</p> },
                { key: "trait", head: "Trait", cell: (q) => (q.skill_category as Skill)?.skill_name ?? "—" },
                { key: "answer", head: "Right answer", cell: (q) => <span className="text-foreground-secondary">{q.options?.find((o) => o._id === q.correct_option_id)?.content ?? "—"}</span> },
                { key: "time", head: "Seconds", num: true, cell: (q) => q.time_seconds ?? "—" },
                ...(canEdit ? [{ key: "actions", head: "Actions", actions: true, cell: (q: Question) => <QuestionActions onEdit={() => setWriting(q)} onDelete={() => handleDelete(q._id!)} /> }] : []),
              ]}
            />
          ) : (
            <div className="space-y-4">
              {departmentQuestions.questions.map((q) => (
                <article key={q._id} className="rounded-card bg-card shadow-resting p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{(q.skill_category as Skill)?.skill_name ?? "No trait"}</Badge>
                      {q.time_seconds && <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" /> {q.time_seconds} seconds</Badge>}
                    </div>
                    {canEdit && <div className="flex gap-2"><QuestionActions onEdit={() => setWriting(q)} onDelete={() => handleDelete(q._id!)} /></div>}
                  </div>
                  {q.scenario && q.scenario.trim() !== q.question_text.trim() && <p className="text-foreground-secondary mt-4 max-w-prose">{q.scenario}</p>}
                  <p className="font-semibold text-foreground mt-2 max-w-prose">{q.question_text}</p>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-4">
                    {q.options?.map((opt, i) => {
                      const right = !!opt._id && opt._id === q.correct_option_id;
                      return (
                        <li key={i} className={`flex items-start gap-2 rounded-control border px-4 py-3 ${right ? "border-border-strong text-foreground" : "border-border text-muted-foreground"}`}>
                          <span className="flex-1">{opt.content}</span>
                          {right && <Badge variant="success">Right answer</Badge>}
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** Whether the bank holds enough questions for one test. */
const Ready = ({ d }: { d: QBank }) => {
  const short = (d.settings?.question_count ?? 20) - d.question_count;
  if (d.assessment_ready == null) return null;
  return <Badge variant={d.assessment_ready ? "success" : "warning"}>{d.assessment_ready ? "Ready" : `Needs ${Math.max(1, short)} more`}</Badge>;
};

const QuestionActions = ({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) => (
  <>
    <Button size="icon" variant="outline" className="size-9" title="Edit" aria-label="Edit this question" onClick={onEdit}><Edit2 className="w-4 h-4" /></Button>
    <Button size="icon" variant="outline" className="size-9" title="Delete" aria-label="Delete this question" onClick={onDelete}><Trash2 className="w-4 h-4" /></Button>
  </>
);

export default QuestionsModule

const QuestionByDeptSkeleton = () => <LoadingCards count={3} label="Loading the question bank" />;
