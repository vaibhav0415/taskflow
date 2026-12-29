export default function Invites({ invites, onAnswer }) {
  return invites.map((invite) => (
    <div key={invite._id} className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-brand-500 bg-brand-50 px-3 py-2 text-sm">
      <span className="mr-auto">
        <b>{invite.invitedBy?.username ?? "Someone"}</b> invited you to <b>{invite.project?.name}</b> as {invite.role}
      </span>
      <button className="btn" onClick={() => onAnswer(invite._id, true)}>Accept</button>
      <button className="btn-ghost" onClick={() => onAnswer(invite._id, false)}>Decline</button>
    </div>
  ));
}
