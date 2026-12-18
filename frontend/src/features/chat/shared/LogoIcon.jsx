// An eight-point compass with a clear centre, sized for the wordmark and answers.
const LogoIcon = ({ size = 34, color = "currentColor" }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40" fill={color}>
    <path fillRule="evenodd" d="M20 0l3.8 12.2 10.4-6.4-6.4 10.4L40 20l-12.2 3.8 6.4 10.4-10.4-6.4L20 40l-3.8-12.2-10.4 6.4 6.4-10.4L0 20l12.2-3.8L5.8 5.8l10.4 6.4L20 0Zm0 13.3L18 18l-4.7 2 4.7 2 2 4.7 2-4.7 4.7-2-4.7-2z" />
  </svg>
);

export default LogoIcon;
