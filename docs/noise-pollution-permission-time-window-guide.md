# Noise-Pollution Permission Conditions and Time-Window Compliance Guide (#3144)

## Official national rules
- Noise Pollution (Regulation and Control) Rules, 2000 — India Code:
  https://upload.indiacode.nic.in/showfile?actid=AC_HR_67_1531_00004_198629_1751961840552&filename=noise_pollution_%28regulation_and_control%29_rules%2C_2000..pdf&type=rule
- Noise Pollution (Regulation and Control) Amendment Rules, 2017:
  https://upload.indiacode.nic.in/showfile?actid=AC_CEN_16_18_00011_198629_1517807327582&filename=2555+dated+10.08.2017+noise+pollution+.pdf&type=rule
- CPCB noise standards overview:
  https://cpcb.nic.in/openpdffile.php?id=VGVuZGVyRmlsZXMvNzUyXzE2NTkwODE2NTNfbWVkaWFwaG90bzI2NjI1LnBkZg%3D%3D
- CPCB State Pollution Control Board / Pollution Control Committee directory:
  https://cpcb.nic.in/openpdffile.php?id=UHVibGljYXRpb25GaWxlLzQ1NDNfMTcwOTAzODQ4OF9tZWRpYWhvdG8xMDU2MC5wZGY%3D
- Integrated Government Online Directory:
  https://igod.gov.in/

## Ambient noise standards
The Schedule to the Rules sets the following ambient limits in dB(A) Leq:
- Industrial: 75 day / 70 night.
- Commercial: 65 day / 55 night.
- Residential: 55 day / 45 night.
- Silence zone: 50 day / 40 night.

Day time is 06:00 to 22:00. Night time is 22:00 to 06:00.

## Loudspeaker / public-address rules
- Rule 5(1): prior written permission from the designated authority is required to use a loudspeaker / public-address system.
- Rule 5(2): loudspeakers, PA systems and specified sound-producing instruments are restricted during night time, except for communication within closed premises or during a public emergency.
- Rule 5(3): a State Government may permit use during 22:00–24:00 on specified cultural, religious or festive occasions, subject to conditions, for no more than 15 days in total in a calendar year. The State Government or an authorised District Authority should specify the dates in advance.
- A festival or holiday is not an automatic exemption. Written permission under Rule 5(1) remains a separate requirement.
- The app validates one order record containing up to 15 listed dates. It cannot calculate the cumulative total across multiple orders; confirm the State's calendar-year total and all conditions with the issuing authority.

## Silence zones and other source restrictions
- Rule 3(5): areas within at least 100 metres around hospitals, educational institutions and courts may be declared silence zones by the State Government. Following the 2017 amendment, an area is not a silence zone unless notified by the State Government.
- Rule 5A restricts horns in silence zones / residential areas at night, sound-emitting construction equipment at night in residential areas and silence zones, and sound-emitting firecrackers in silence zones / at night.
- Rule 5(4) sets boundary limits for loudspeaker / PA systems in public places and privately owned sound systems.

## Complaints and designated authorities
- Rule 2(c): the designated authority can include a District Magistrate, Police Commissioner or another officer not below the rank of Deputy Superintendent of Police, as designated under applicable law.
- Rule 4(3): State Pollution Control Boards / Pollution Control Committees have a technical data and monitoring role. That does not automatically make the SPCB / PCC the event-permission issuer.
- Rule 7: a complaint may be made if the applicable ambient standard is exceeded by 10 dB(A) or more, or where a night-time restriction under the Rules is violated.
- The correct authority and contact must be verified from the current State / UT notification. The guide does not assume that the same office issues permissions in every district.

## State festival exemption source records
A local source record may be saved only when it includes the State / UT, issuing State Government / authorised District Authority, event dates, permitted time window, effective period and official HTTPS order URL. The record is marked pending independent review and is not a permit. Confirm that the source is current and that the cumulative 15-day allowance has not already been used.

## Observation privacy and decibel limits
The guide records only a date, time, broad public locality and source category. It does not capture or upload audio, identify bystanders or accept personal case details. A phone microphone is not a calibrated sound-level meter and cannot establish an official decibel reading.

## Navigation
Explore → Noise Permission Time-Window Guide, or visit /learn/noise-permission-time-window-guide.

## Tests
npx vitest run src/features/nsoc26-3144-noise-permissions
