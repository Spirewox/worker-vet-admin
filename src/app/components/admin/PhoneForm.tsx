import { useState } from "react";
import { toast } from "react-toastify";
import { useAdminPermissions } from "../../lib/adminLevel";
import { useSavePhone } from "../../hooks/useHiring";
import type { Person } from "../../interface/hiring.interface";
import { isOn } from "../../lib/features";
import { callUrl } from "../../lib/hiring";
import { PHONE_HELP, fullPhone } from "../../lib/phone";
import { Input } from "../ui/input";
import { Field, FormDialog } from "./Form";

type Who = Pick<Person, "_id" | "full_name" | "phone">;

/** HR types in the number a candidate gave them, or corrects the one on record. */
export const PhoneForm = ({ of: who, onClose, onSaved }: { of: Who; onClose: () => void; onSaved?: (phone: string) => void }) => {
  const was = who.phone?.trim() ?? "";
  const [phone, setPhone] = useState(was);
  const [wrong, setWrong] = useState(false);
  const save = useSavePhone();

  const submit = () => {
    const number = fullPhone(phone);
    setWrong(!number);
    if (!number) return false;
    save.mutate({ id: who._id, phone: `+${number}` }, {
      onSuccess: () => { toast.success("Phone number saved."); onSaved?.(`+${number}`); onClose(); },
      onError: (x) => { toast.error(`The number was not saved. ${x.message}`); },
    });
  };

  return (
    <FormDialog title={was ? "Change the phone number." : "Add a phone number."} lead={`For ${who.full_name}. The HR team calls and messages them on it.`}
      yes="Save the number" busy={save.isPending} dirty={phone.trim() !== was} onSubmit={submit} onClose={onClose}>
      <Field label="Phone number" id="hr-phone" hint={PHONE_HELP} problem={wrong ? `This number is not complete. ${PHONE_HELP}` : undefined}>
        <Input id="hr-phone" type="tel" autoComplete="off" data-start placeholder="0803 000 0001" value={phone} aria-invalid={wrong} aria-describedby="hr-phone-note"
          onChange={(e) => { setPhone(e.target.value); setWrong(false); }} />
      </Field>
    </FormDialog>
  );
};

/** The number on record, to call, and the way to add or change it. */
export const PhoneLine = ({ of: who, onSaved }: { of: Who; onSaved: (phone: string) => void }) => {
  const { canManageHiring } = useAdminPermissions();
  const [open, setOpen] = useState(false);
  const phone = who.phone?.trim();
  const call = callUrl(phone);
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-sm">
      {call ? <a href={call} aria-label={`Call ${who.full_name} on ${phone}`} className="inline-flex items-center min-h-11 tabular-nums hover:underline underline-offset-4">{phone}</a>
        : <span className="text-muted-foreground">{phone ? `${phone} is not complete` : "No phone number on record"}</span>}
      {canManageHiring && isOn("candidatePhoneEdit") && <button type="button" onClick={() => setOpen(true)} className="min-h-11 font-semibold text-primary hover:underline underline-offset-4">{phone ? "Change the number" : "Add a phone number"}</button>}
      {open && <PhoneForm of={who} onSaved={onSaved} onClose={() => setOpen(false)} />}
    </div>
  );
};
