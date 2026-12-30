import { messageFor } from '../../../shared/components/FormDialog';
import { Screen } from '../../../shared/components/Screen';
import { useToast } from '../../../shared/components/Toast';
import { giveFile } from '../../../shared/files';
import { formatNepaliMonth, nepaliMonthName, type NepaliMonth } from '../../../shared/nepaliDates';
import { monthAddress } from '../addresses';
import { drawNote } from '../components/notePicture';
import { rupees } from '../components/rupees';
import { BillForm } from '../forms/BillForm';
import { PaymentForm } from '../forms/PaymentForm';
import type { Tenant } from '../model/types';
import { findWorkedBill, type WorkedBill } from '../rules/bills';
import { floorName } from '../rules/describe';
import { noteText, writeNote, type Note } from '../rules/note';
import { useOpenForm } from '../state/FormsContext';
import { useRent } from '../state/RentContext';
import { billChange } from '../storage/items';

/** One tenant's bill for a month: the note to send, and whether it has been paid. */
export function BillScreen({ tenantId, month }: { tenantId: string; month: NepaliMonth }) {
  const { data } = useRent();
  const openForm = useOpenForm();
  const tenant = data.tenants.find((tenant) => tenant.id === tenantId);
  if (!tenant) return <p className="screen">This bill isn’t here any more.</p>;

  const worked = findWorkedBill(data, tenant, month);
  const isPaid = worked !== undefined && worked.bill.received !== null;
  const edit = () =>
    openForm((onClose) => <BillForm tenant={tenant} month={month} onClose={onClose} />);

  return (
    <Screen title={floorName(data, tenant)}>
      <a className="back-link bill-back" href={monthAddress(month)}>
        ‹ {formatNepaliMonth(month)}
      </a>
      {worked ? (
        <Bill worked={worked} floor={floorName(data, tenant)} />
      ) : (
        <p className="soft">No reading for {nepaliMonthName(month)} yet.</p>
      )}
      {!isPaid && (
        <button className={worked ? 'wide' : 'wide primary'} onClick={edit}>
          {worked ? 'Change reading or milk' : 'Add reading'}
        </button>
      )}
      {worked && <Payment worked={worked} tenant={tenant} />}
    </Screen>
  );
}

function Bill({ worked, floor }: { worked: WorkedBill; floor: string }) {
  const { save } = useRent();
  const showToast = useToast();
  const note = writeNote(worked);
  const markShared = () => save([billChange({ ...worked.bill, sharedAt: Date.now() })]);

  async function sharePicture() {
    try {
      const name = `${floor} ${worked.bill.month}.png`;
      if (await giveFile(name, await drawNote(note), 'image/png')) await markShared();
    } catch (problem) {
      console.error(problem);
      showToast({ message: 'The picture couldn’t be made. Copy it as text instead.' });
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(noteText(note));
      await markShared();
      showToast({ message: 'Copied. Paste it into a message.' });
    } catch {
      showToast({ message: 'That couldn’t be copied. Share the picture instead.' });
    }
  }

  return (
    <>
      <NotePreview note={note} />
      <div className="buttons bill-buttons">
        <button className="primary" onClick={sharePicture}>
          Share picture
        </button>
        <button onClick={copyText}>Copy text</button>
      </div>
    </>
  );
}

const NotePreview = ({ note }: { note: Note }) => (
  <section className="note-preview" lang="ne" aria-label="Note for the tenant">
    <h2 lang="en">{note.title}</h2>
    {note.lines.map((line) => (
      <p key={line}>{line}</p>
    ))}
    <p className="note-total">{note.total}</p>
  </section>
);

function Payment({ worked, tenant }: { worked: WorkedBill; tenant: Tenant }) {
  const { save } = useRent();
  const openForm = useOpenForm();
  const showToast = useToast();
  const { bill, leftOver } = worked;

  if (bill.received === null) {
    return (
      <button
        className="wide"
        onClick={() =>
          openForm((onClose) => <PaymentForm worked={worked} tenant={tenant} onClose={onClose} />)
        }
      >
        Mark as paid
      </button>
    );
  }

  const undo = () =>
    save([billChange({ ...bill, received: null, paidRates: null })]).catch((problem) =>
      showToast({ message: messageFor(problem) }),
    );
  return (
    <div className="notice paid-notice">
      <p>
        Received {rupees(bill.received)}.
        {leftOver > 0 && ` ${rupees(leftOver)} comes off the next bill.`}
        {leftOver < 0 && ` ${rupees(-leftOver)} is added to the next bill.`}
      </p>
      <button onClick={undo}>Not paid</button>
    </div>
  );
}
