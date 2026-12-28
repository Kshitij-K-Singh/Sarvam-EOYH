import type { Kind } from "@/lib/types";

export function Logo() {
  return (
    <div className="logo flex items-center">
      <svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true">
        <path
          d="M3 18v4m6-10v16m6-22v28m6-31v34m6-25v16m6-18v20m6-14v8"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      Kaansen
    </div>
  );
}

function Bill() {
  return (
    <g transform="rotate(-13 160 91)">
      <g stroke="#15162e" strokeWidth="3.3" strokeLinejoin="round">
        <path
          fill="#f8f7e8"
          d="M111 72C83 78 55 50 27 21Q18 43 39 60L27 56Q28 76 53 84L41 85Q52 106 99 103Z"
        />
        <path
          fill="#f8f7e8"
          d="M213 68Q265 65 297 28Q298 55 278 68L289 66Q283 85 262 90L272 91Q257 110 217 102Z"
        />
        <path
          fill="none"
          d="M39 60q16 16 41 23M53 84l15 5M278 68q-11 8-30 11M262 90l-15 2"
        />
        <path
          fill="#849d45"
          d="M89 52q41 17 80 5t68-5l-11 92q-25-7-66 4t-83-6z"
        />
        <path
          fill="url(#ink)"
          strokeWidth="1.6"
          d="M88 52q41 17 80 5t69-5l-11 92q-25-7-66 4t-83-6z"
        />
        <path
          fill="#d0fc6c"
          d="M88 42C155 72 177 20 239 42L226 131C182 116 138 163 75 130Z"
        />
        <path
          fill="url(#dots)"
          strokeWidth="1.5"
          d="M88 42C155 72 177 20 239 42L226 131C182 116 138 163 75 130Z"
        />
        <path
          fill="#d2fc72"
          strokeWidth="2.5"
          d="M105 56Q131 62 164 52T216 45Q215 55 227 58L218 109Q207 108 204 120Q194 119 154 130T98 128Q98 118 86 115L94 67Q105 70 105 56Z"
        />
        <g transform="rotate(11 157 90) skewX(-6)">
          <ellipse
            cx="166"
            cy="90"
            rx="29"
            ry="33"
            fill="url(#dots)"
            strokeWidth="2.6"
          />
          <ellipse
            cx="166"
            cy="90"
            rx="25"
            ry="29"
            fill="#d2fc72"
            strokeWidth="1.4"
          />
          <path
            fill="#15162e"
            stroke="none"
            d="M154 73h27l-2.5 4H173q2 2 2 5h6l-2.5 4H175q-1 9-12 11l13 13h-7l-14-15v-2q13 1 14-7h-16l2-4h14q0-4-7-5h-10Z"
          />
        </g>
        <circle cx="111" cy="94" r="5" fill="#15162e" />
        <circle cx="202" cy="79" r="5" fill="#15162e" />
      </g>
    </g>
  );
}
export function Artwork({ kind, chai }: { kind: Kind; chai: boolean }) {
  return (
    <svg className="art" viewBox="0 0 322 196" fill="none" aria-hidden="true">
      <defs>
        <pattern id="ink" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0v5" stroke="#15162e" strokeWidth="2" />
        </pattern>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".78" fill="#15162e" />
        </pattern>
      </defs>
      <g strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M14 144l38-10m-25 20l25-7m162 8 37-12m-26 19 16-5M85 50l22 4"
          stroke="#8584c2"
        />
        <path
          d="M78 39c10-1 13-6 14-18 1 12 4 16 14 18-10 1-13 7-14 17-1-11-5-16-14-17Zm173 81c11-1 16-7 17-19 2 12 6 18 17 19-12 2-15 7-17 20-1-13-6-18-17-20Z"
          stroke="#d0fc6c"
        />
        <path
          d="M159 25v13m-6-7h12M285 79v11m-6-6h12M44 119v9m-5-4h10"
          stroke="#fff"
        />
      </g>
      {kind === "payment" ? (
        <Bill />
      ) : (
        <g
          transform="translate(155 101) rotate(-12)"
          fill="#d0fc6c"
          stroke="#15162e"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {kind === "language" ? (
            <>
              <path
                d="M-80-50Q-80-74-56-74H10Q36-74 36-50V-10Q36 12 14 12H-36L-60 31V12Q-80 12-80-10Z"
                fill="#f8f7e8"
              />
              <path d="M-22-8Q-22-34 8-34H58Q82-34 82-11V24Q82 45 65 45L66 66L39 45H0Q-22 45-22 25Z" />
              <path
                d="M-64-27v-8M-54-15v-32M-44-8v-45M-34-22v-18"
                strokeWidth="6"
              />
              <text
                x="29"
                y="29"
                fontSize="62"
                textAnchor="middle"
                fill="#171830"
                stroke="none"
                fontWeight="800"
              >
                ?
              </text>
            </>
          ) : kind === "rail" ? (
            <>
              <rect x="-63" y="-65" width="126" height="117" rx="27" />
              <rect
                x="-50"
                y="-38"
                width="100"
                height="46"
                rx="7"
                fill="#272844"
              />
              <path d="M0-36V8M-17-51h34M-32 52l-23 21h110L32 52" />
              <circle cx="-38" cy="29" r="9" fill="#fff" />
              <circle cx="38" cy="29" r="9" fill="#fff" />
              <path d="M-32-11l13-13m41 8 8-8" stroke="white" />
            </>
          ) : chai ? (
            <>
              <path
                d="M36-23Q120-47 57 23L40 31"
                stroke="#d0fc6c"
                strokeWidth="11"
                fill="none"
              />
              <path d="M-60-33H60Q52 65 0 65T-60-33Z" />
              <ellipse cy="-33" rx="60" ry="13" fill="#fff" />
              <path
                d="M-20-59q-10-9 0-19m39 20q-10-10 0-22"
                fill="none"
                stroke="#fff"
              />
            </>
          ) : (
            <>
              <rect x="-47" y="-69" width="94" height="142" rx="17" />
              <rect
                x="-37"
                y="-50"
                width="74"
                height="96"
                fill="#262745"
                rx="4"
              />
              <circle cy="59" r="5" />
              <path
                d="M-8-59H8M-18-7V7M-9-15V15M0-26V26M9-14V14M18-6V6"
                stroke="#d0fc6c"
                strokeWidth="5"
              />
              <path
                d="M62-30q23 22 0 44M78-43q37 35 0 69M-63-30q-23 22 0 44M-79-43q-37 35 0 69"
                fill="none"
                stroke="#fff"
              />
            </>
          )}
        </g>
      )}
    </svg>
  );
}
