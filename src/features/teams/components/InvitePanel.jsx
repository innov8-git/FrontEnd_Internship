import { useMemo, useRef, useState } from 'react';
import { Button, Card, CardBody, CardHeader, toast } from '@/shared/components/ui';
import { Send, UserPlus } from '@/shared/icons';
import { INVITE_EXPIRY_DAYS, TEAM_MAX_MEMBERS } from '@/shared/constants';
import { getErrorMessage, getFieldErrors } from '@/shared/utils/errors';
import { pluralize } from '@/shared/utils/helpers';
import { useInviteMembers } from '../hooks/useTeamMutations';
import { blockedInviteEmails, seatsLeft } from '../utils/teamUtils';
import { EmailChipsInput } from './EmailChipsInput';

/**
 * Leader-only panel to invite teammates for unfilled seats (both before payment AND after payment
 * for any remaining paid seats).
 */
export function InvitePanel({
  teamId,
  members,
  targetSize = TEAM_MAX_MEMBERS,
  college = '',
  isPaid = false,
  ownEmail,
  className,
}) {
  const invite = useInviteMembers(teamId);
  const [emails, setEmails] = useState([]);
  const [draft, setDraft] = useState('');
  const [formError, setFormError] = useState(null);
  const inputRef = useRef(null);

  const remaining = seatsLeft(members, targetSize);
  const blocked = useMemo(() => blockedInviteEmails(members), [members]);

  const handleEmailsChange = (next) => {
    setEmails(next);
    if (formError) setFormError(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (invite.isPending) return;
    if (draft.trim()) {
      inputRef.current?.focus();
      return;
    }
    if (emails.length === 0) {
      setFormError('Add at least one email address.');
      inputRef.current?.focus();
      return;
    }
    setFormError(null);
    const sent = emails;
    invite.mutate(sent, {
      onSuccess: (result) => {
        const count = result?.items?.length || sent.length;
        toast.success(count === 1 ? 'Invite sent' : `${count} invites sent`, {
          description: isPaid
            ? `Invites are valid for ${INVITE_EXPIRY_DAYS} days. Teammates join and start immediately.`
            : `Invites are valid for ${INVITE_EXPIRY_DAYS} days.`,
        });
        setEmails([]);
      },
      onError: (error) => {
        const fieldMessage = Object.values(getFieldErrors(error))[0];
        setFormError(fieldMessage || getErrorMessage(error, "Couldn't send the invites."));
      },
    });
  };

  const seatWord = isPaid ? 'paid' : '';

  return (
    <Card padding="none" className={className}>
      <CardHeader
        icon={UserPlus}
        title="Invite teammates"
        description={`Room for ${pluralize(remaining, `more ${seatWord} person`.replace(/\s+/g, ' '), `more ${seatWord} people`.replace(/\s+/g, ' '))}${college ? ` from ${college}` : ''}. Invites expire after ${INVITE_EXPIRY_DAYS} days.`}
      />
      <CardBody>
        <form noValidate onSubmit={handleSubmit} className="space-y-4" aria-label="Invite teammates">
          <EmailChipsInput
            ref={inputRef}
            label="Email addresses (personal emails allowed)"
            value={emails}
            onChange={handleEmailsChange}
            onDraftChange={setDraft}
            max={remaining}
            ownEmail={ownEmail}
            blocked={blocked}
            error={formError}
            disabled={invite.isPending}
          />
          <Button
            type="submit"
            leftIcon={Send}
            loading={invite.isPending}
            disabled={remaining === 0}
            fullWidth
          >
            {emails.length > 1 ? `Send ${emails.length} invites` : 'Send invite'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

export default InvitePanel;
