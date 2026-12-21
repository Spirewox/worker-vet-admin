import { Tip } from "../brand/Tip";
import { useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/card";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { Dropdown } from "../brand/Dropdown";
import { Check, Trash2 } from "../brand/icons";
import type{ Question } from "../../interface/question.interface";
import type { Department, Skill } from "../../interface/settings.interface";

interface QuestionEditorProps {
  question: Question;
  index: number;
  skillsData: Skill[];
  departmentsData: Department[];
  onChange: (updated: Question) => void;
  onRemove: () => void;
  onValidityChange?: (isValid: boolean) => void;
}

export function QuestionEditor({
  question,
  index,
  skillsData,
  departmentsData,
  onChange,
  onValidityChange,
  onRemove
}: QuestionEditorProps) {

  const errors = useMemo(() => {
    if (!question) return {};

    const newErrors: Record<string, string> = {};

    if (!question.skill_category) newErrors.skill_category = "Skill is required";
    if (!question.department) newErrors.department = "Department is required";
    if (!question.scenario?.trim()) newErrors.scenario = "Scenario cannot be empty";
    if (!question.question_text?.trim()) newErrors.question_text = "Question text is required";

    if (!question.options || question.options.length < 2) {
      newErrors.options = "At least 2 options are required";
    } else if (question.options.some(opt => !opt.content.trim())) {
      newErrors.options = "All options must be filled";
    }

    if (question.correct_option_index === undefined) {
      newErrors.correct_option_index = "Select the correct option";
    }

    return newErrors;
  }, [question]);

  const isValid = Object.keys(errors).length === 0;

  useEffect(() => {
    onValidityChange?.(isValid);
  }, [isValid, onValidityChange]);

  // useEffect(() => {
  //   if (onValidityChange) {
  //     onValidityChange(Object.keys(errors).length === 0);
  //   }
  // }, [errors, onValidityChange]);

  // const isValid = Object.keys(errors).length === 0;

  return (
    <Card className="border-border bg-accent/30">
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle>Question {index + 1}</CardTitle>
          <CardDescription>Edit before submitting</CardDescription>
        </div>

        <Button
          size="icon"
          variant="destructive"
          onClick={onRemove}
          title="Remove question"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Skill + Department */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Trait</Label>
            <Dropdown label="Trait" placeholder="Choose a trait" value={String(question.skill_category ?? "")}
              onChange={(skill_category) => onChange({ ...question, skill_category })}
              options={skillsData.map((k) => ({ value: k._id, label: k.skill_name }))} />
            {errors.skill_category && <p className="text-destructive text-xs">{errors.skill_category}</p>}
          </div>

          <div className="space-y-2">
            <Label>Department</Label>
            <Dropdown label="Department" placeholder="Choose a department" value={question.department}
              onChange={(department) => onChange({ ...question, department })}
              options={departmentsData.map((d) => ({ value: d._id, label: d.department_name }))} />
            {errors.department && <p className="text-destructive text-xs">{errors.department}</p>}
          </div>
        </div>

        {/* Scenario */}
        <div className="space-y-2">
          <Label>Scenario</Label>
          <Textarea
            placeholder="Describe the workplace situation..."
            value={question.scenario || ""}
            onChange={(e) => onChange({ ...question, scenario: e.target.value })}
          />
          {errors.scenario && <p className="text-destructive text-xs">{errors.scenario}</p>}
        </div>

        {/* Question + Time */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-2">
            <Label>Question</Label>
            <Input
              placeholder="What should the employee do?"
              value={question.question_text || ""}
              onChange={(e) => onChange({ ...question, question_text: e.target.value })}
            />
            {errors.question_text && <p className="text-destructive text-xs">{errors.question_text}</p>}
          </div>

          <div className="space-y-2">
            <Label>Time limit in seconds</Label>
            <Input
              type="number"
              min={10}
              max={300}
              value={question.time_seconds || 30}
              onChange={(e) => onChange({ ...question, time_seconds: parseInt(e.target.value) || 30 })}
            />
          </div>
        </div>

        {/* Options */}
        <div className="space-y-3">
          <Label>Options</Label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {question.options?.map((opt, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <Input
                  placeholder={`Option ${idx + 1}`}
                  value={opt.content}
                  onChange={(e) => {
                    const newOpts = [...(question.options || [])];
                    newOpts[idx].content = e.target.value;
                    onChange({ ...question, options: newOpts });
                  }}
                />

                <Tip text={idx === question.correct_option_index ? "The correct answer" : "Mark as correct"}>
                  <button type="button" className="wv-toggle" aria-pressed={idx === question.correct_option_index} aria-label={`Option ${idx + 1} is correct`}
                    onClick={() => onChange({ ...question, correct_option_index: idx })}>
                    <Check className="w-5 h-5" />
                  </button>
                </Tip>
              </div>
            ))}
          </div>
          {errors.options && <p className="text-destructive text-xs">{errors.options}</p>}
          {errors.correct_option_index && <p className="text-destructive text-xs">{errors.correct_option_index}</p>}
        </div>

        {/* Submit Validation */}
        {!isValid && (
          <p className="text-destructive text-sm mt-2">
            Please fill all required fields before submitting.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
