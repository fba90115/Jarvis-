/* Stage Planner: stage templates.
   Every number here is copied from the venue's own published document (linked in src).
   front / rear / depth are in metres. Where a venue publishes only a width and a depth,
   the outline is drawn as a plain rectangle and "note" says so. Always check the venue's
   current technical rider before you finalise a plan. */
'use strict';

const SP_VENUES = [
  {
    id: 'esplanade-ch', name: 'Esplanade Concert Hall',
    riserHeights: [0.15, 0.3, 0.45, 0.6],
    risers: 'Deployable orchestra riser system at fixed heights of 0.15, 0.3, 0.45 and 0.6 m. The venue does not publish tier widths, depths or positions, so risers drawn here are sized to your rows.',
    front: 27.1, rear: 27.1, depth: 12, curve: 'halfEllipse',
    basis: '27.1 m wide at the downstage edge, 12 m deep',
    facts: [
      ['Platform', 'Semi-circular, 27.1 m (w) at downstage edge x 12 m (d)'],
      ['Riser system', 'Deployable, fixed heights 0.15 / 0.3 / 0.45 / 0.6 m'],
      ['Forestage lift', '18 m (w) x 4 m (d), stage extension or 94 seats'],
      ['Choir stalls', '197 seats in the gallery behind the platform'],
      ['Organ', 'Klais pipe organ, 61 stops'],
      ['Platform door', '1.9 m (w) x 2 m (h)'],
      ['Seats', '1,628 (1,825 with choir stalls)']
    ],
    note: 'The venue describes the platform as semi-circular and publishes only its front width and depth. The curve here is a half ellipse drawn through those two numbers, so the real edge will differ. Ask Esplanade for the stage plan before you fix positions near the edge.',
    src: ['https://edge.sitecorecloud.io/theesplanad5789-esplanade9e9b-prod2dbd-27bc/media/feature/esplanade/download-component/venues-for-hire/concert-hall/esplanade-concert-hall-technical-brief.pdf'],
    srcLabel: 'Esplanade Concert Hall technical brief (updated 21 Feb 2025)'
  },
  {
    id: 'vch', name: 'Victoria Concert Hall',
    riserHeights: [0.2, 0.45, 0.75],
    risers: 'The hall has a default riser set-up. A 2019 venue stage drawing marks three tiers at +200, +450 and +750 mm, and those heights are used here. Tier widths and depths have not been read off that drawing yet, so the footprint is sized to your rows. Changing the default layout costs extra crew time, charged to the hirer.',
    front: 19.08, rear: 19.08, depth: 9.56, xoff: 0.095,
    basis: 'Main performance area 19.08 m (w) x 9.56 m (d)',
    facts: [
      ['Main performance area', '19.08 m (w) x 9.56 m (d)'],
      ['Centre line to stage left door', '9.64 m'],
      ['Centre line to stage right door', '9.45 m'],
      ['Stage height (apron)', '0.96 m'],
      ['Floor', 'Parquet, 7.5 kN/m2'],
      ['Pianos', 'Yamaha CF6 grand, Yamaha YUS-1 upright'],
      ['Seats', '673 (stalls 538, circle 135)']
    ],
    note: 'Drawn as a rectangle from the published width and depth. The hall has a default riser set-up shown on a plan that is not included here.',
    src: ['https://www.artshousegroup.sg/images/venues-microsite/vtvch/venue/venue-info/victoria-concert-hall/VCH_Technical_Specs_Updated_090323.pdf'],
    srcLabel: 'VCH technical specifications (updated 9 Mar 2023)'
  },
  {
    id: 'sch', name: 'Singapore Conference Hall (SCO Concert Hall)',
    risers: 'The venue booklet gives no riser sizes or heights. Risers drawn here are sized to your rows. Ask the venue for its riser plan.',
    front: 17.41, rear: 11.41, depth: 11.11,
    basis: 'Downstage edge 17.41 m, upstage edge 11.41 m, depth 11.11 m',
    facts: [
      ['Downstage edge', '17.41 m (w)'],
      ['Upstage edge', '11.41 m (w)'],
      ['Depth', '11.11 m'],
      ['Seats', '750 (stalls 333, circle 417)']
    ],
    note: 'Drawn as a straight-sided taper between the two published edge widths.',
    src: ['https://sco.com.sg/wp-content/uploads/2026/01/SCH-Venue-Booklet-Latest-as-of-22012026.pdf'],
    srcLabel: 'SCH venue booklet (22 Jan 2026)'
  },
  {
    id: 'sota-ch', name: 'SOTA Concert Hall',
    risers: 'Four fixed tiered risers with published sizes and heights. Their positions are not published: "Show the hall\'s risers" stacks them against the back wall, centred, highest at the back.',
    houseRisers: [['Tier 1', 9.2, 1.2, 0.2], ['Tier 2', 9, 1.9, 0.35], ['Tier 3', 9.3, 2.1, 0.5], ['Tier 4', 10.4, 2.5, 0.65]],
    front: 15.6, rear: 13.8, depth: 10.8,
    basis: '15.6 m (w) to 13.8 m (w) x 10.8 m (d)',
    facts: [
      ['Stage', '15.6 m (w) to 13.8 m (w) x 10.8 m (d)'],
      ['Tiered riser 1 (lowest)', '9.2 m (w) x 1.2 m (d), 0.2 m high'],
      ['Tiered riser 2', '9 m (w) x 1.9 m (d), 0.35 m high'],
      ['Tiered riser 3', '9.3 m (w) x 2.1 m (d), 0.5 m high'],
      ['Tiered riser 4 (highest)', '10.4 m (w) x 2.5 m (d), 0.65 m high'],
      ['Choir wagon', '12.1 m (w) x 4 m (d), 80 performers'],
      ['Loose risers', 'Nivoflex 2 x 1 m (22), Butec 1.82 x 1 m (50)'],
      ['Chairs and stands', '120 music chairs, 120 stands, 15 high stools'],
      ['Pianos', '2 Steinway D'],
      ['Seats', '560, plus 68 restricted view']
    ],
    note: 'The venue gives two widths without saying which is downstage. This outline puts the wider 15.6 m edge at the front. Confirm with SOTA. The choir wagon moves up and downstage, which changes the usable depth.',
    src: ['https://www.sota.edu.sg/wp-content/uploads/2026/03/Tech-specs-CH-2026-1.pdf'],
    srcLabel: 'SOTA Concert Hall tech specs 2026'
  },
  {
    id: 'ucc-hba', name: 'NUS UCC Ho Bee Auditorium',
    risers: 'SYF 2027 band: fixed seating in 4 curved rows plus percussion risers, with 16 of the 23 chairs in row 4 on risers. Riser sizes and heights are not published, so the ones drawn are estimates.',
    front: 14, rear: 14, depth: 13.45,
    basis: 'Standard performance area 14 m (w) x 13.45 m (d)',
    facts: [
      ['Performance area (standard, with legs and cyclorama)', '14 m (w) x 13.45 m (d)'],
      ['Performance area (without legs and cyclorama)', '15.94 m (w) x 15 m (d)'],
      ['Proscenium', '15.94 m (w) x 11.48 m (h)'],
      ['Apron depth', '1.74 m'],
      ['Full stage', '33.46 m (w) x 15 m (d)'],
      ['Stage height from auditorium floor', '1.07 m'],
      ['Floor', 'Wood on concrete'],
      ['Seats', '1,607 (1,710 maximum)'],
      ['SYF 2027 band seating', 'Row 1: 16 chairs, 12 stands. Row 2: 22 chairs, 16 stands. Row 3: 26 chairs, 20 stands. Row 4: 23 chairs, 18 stands (16 chairs on risers). Percussion: 14 stands'],
      ['SYF 2027 backline', 'Timpani (4), concert bass drum, tubular bells, marimba, xylophone, glockenspiel, gong, vibraphone, drum kit']
    ],
    note: 'The outline is the standard 14 m x 13.45 m performance area as a plain rectangle. For SYF an acoustic shell is set on stage, which may change the usable area. The SYF seating numbers come from Band Fusion\'s summary of the SYF 2027 guidelines (18 Oct 2026), not from MOE directly. Check the official info pack sent to your school.',
    src: ['https://uci.nus.edu.sg/wp-content/uploads/2026/01/Rate-sheet_UCC-HBA-n-Tech-Specs.pdf', 'https://bandfusion.sg/2026/10/syf-2027-what-you-need-to-know/'],
    srcLabel: 'UCC Ho Bee Auditorium rate sheet and tech specs (2026)'
  },
  {
    id: 'sccc', name: 'SCCC Far East Organization Auditorium',
    front: 21, rear: 21, depth: 13.2,
    basis: 'Main stage 21 m (w) x 13.2 m (d)',
    facts: [
      ['Main stage', '21 m (w) x 13.2 m (d)'],
      ['Back stage', '21 m (w) x 4.6 m (d)'],
      ['Clear height', '8.2 m (5.4 m to the curtain border)'],
      ['Floor', 'Timber sprung, 7.5 kN/m2'],
      ['Risers (ask venue)', '6 x 8 ft tri-height, 4 x 8 ft fold and set, choral riser'],
      ['Conductor platform', '1 x 1 m, 0.2 m high'],
      ['Seats', '533']
    ],
    note: 'Drawn as a rectangle from the published width and depth. Curtains and bars are 19 m long, so the working width inside the masking is narrower.',
    src: ['https://cdn.singaporeccc.org.sg/sccc/uploads/2025/03/SCCC-Auditorium-Technical-Brief_Updated-11Mar2025.pdf'],
    srcLabel: 'SCCC Auditorium technical brief (updated 11 Mar 2025)'
  },
  {
    id: 'ucc-hall', name: 'NUS UCC Ho Bee Auditorium',
    front: 15.94, rear: 15.94, depth: 15,
    basis: 'Performance area 15.94 m (w) x 15.00 m (d), without legs and cyclorama',
    facts: [
      ['Performance area', '15.94 m (w) x 15.00 m (d) without legs and cyc'],
      ['With legs and cyc', '14.00 m (w) x 13.45 m (d)'],
      ['Proscenium', '15.94 m (w) x 11.48 m (h)'],
      ['Apron depth', '1.74 m (not drawn)'],
      ['Full stage, wall to wall', '33.46 m (w) x 15.00 m (d)'],
      ['Wings', 'Stage left 10.20 m, stage right 9.15 m'],
      ['Orchestra pit', '11.96 to 13.97 m wide, 3.73 m deep at centre'],
      ['Stage height', '1.07 m'],
      ['Seats', '1,607 default, 1,710 maximum']
    ],
    note: 'The outline is the performance area behind the proscenium, with the front edge on the proscenium line. The venue says 90 musicians fit on stage with the forestage extension.',
    src: ['https://uci.nus.edu.sg/wp-content/uploads/2026/01/Rate-sheet_UCC-HBA-n-Tech-Specs.pdf'],
    srcLabel: 'UCC Ho Bee Auditorium rate sheet and tech specs (Jan 2026)'
  },
  {
    id: 'ucc-theatre', name: 'NUS UCC Theatre',
    front: 11.8, rear: 11.8, depth: 10.78,
    basis: 'Performance area 11.80 m (w) x 10.78 m (d)',
    facts: [
      ['Performance area', '11.80 m (w) x 10.78 m (d)'],
      ['Proscenium', '11.80 m (w) x 7.00 m (h)'],
      ['Stage depth', '11.95 m (12.45 m apron to rear wall)'],
      ['Full stage, wall to wall', '24.61 m (w) x 11.95 m (d)'],
      ['Wings', 'Stage left 2.00 m, stage right 7.35 m'],
      ['Stage height', '0.85 m'],
      ['Seats', '425']
    ],
    note: 'The same document also says "Proscenium is 11.15 m by 7 m, performance area 11.5 m by 11 m" in its prose. The table figures are used here. The venue says 80 musicians fit on stage, up to 100 with the forestage.',
    src: ['https://uci.nus.edu.sg/wp-content/uploads/2026/01/Rate-sheet_UCC-Theatre-n-Tech-Specs.pdf'],
    srcLabel: 'UCC Theatre rate sheet and tech specs (Jan 2026)'
  },
  {
    id: 'esplanade-rs', name: 'Esplanade Recital Studio',
    front: 15, rear: 15, depth: 11,
    basis: 'Useable performance space 15 m (w) x 11 m (d)',
    facts: [
      ['Useable performance space', '15 m (w) x 11 m (d), wall to wall at widest points'],
      ['Room', '24 m (w) x 14.8 m (d), semi-circular'],
      ['Floor', 'Flat hardwood floor, no raised stage'],
      ['Studio doors', '1.7 m (w) x 2 m (h)'],
      ['Seats', '245 on retractable bleachers and flat floor']
    ],
    note: 'Drawn as a rectangle. The room is semi-circular and the published size is measured at the widest points, so the corners of this rectangle are not all usable.',
    src: ['https://edge.sitecorecloud.io/theesplanad5789-esplanade9e9b-prod2dbd-27bc/media/feature/esplanade/download-component/venues-for-hire/recital-studio/esplanade-recital-studio-technical-brief.pdf'],
    srcLabel: 'Esplanade Recital Studio technical brief'
  },
  {
    id: 'esplanade-th', name: 'Esplanade Theatre',
    front: 16.3, rear: 16.3, depth: 23.6,
    basis: 'Hard proscenium 16.3 m wide, main stage 23.6 m deep',
    facts: [
      ['Hard proscenium', '16.3 m (w) x 14 m (h at centre)'],
      ['False proscenium', 'Adjustable, 13.1 to 18.6 m wide'],
      ['Main stage', '38.8 m (w) x 23.6 m (d)'],
      ['Small pit / 1 elevator', '18 m (w) x 3 m (d)'],
      ['Medium pit / 2 elevators', '18 m (w) x 5 m (d)'],
      ['Large pit / 3 elevators', '18 m (w) x 7 m (d)'],
      ['Seats', '1,948']
    ],
    note: 'The outline is the strip of main stage seen through the hard proscenium, 16.3 m wide for the full 23.6 m depth. The stage itself is 38.8 m wide.',
    src: ['https://edge.sitecorecloud.io/theesplanad5789-esplanade9e9b-prod2dbd-27bc/media/feature/esplanade/download-component/venues-for-hire/theatre/esplanade-theatre-technical-brief.pdf'],
    srcLabel: 'Esplanade Theatre technical brief (updated 7 Apr 2022)'
  },
  {
    id: 'vt', name: 'Victoria Theatre',
    front: 10, rear: 10, depth: 15,
    basis: 'Main performance area 10 m (w) x 15 m (d)',
    facts: [
      ['Main performance area', '10 m (w) x 15 m (d)'],
      ['Proscenium (fixed)', '10 m (w) x 6.5 m (h)'],
      ['Setting line to rear wall', '15.50 m'],
      ['Wall to wall', '21.17 m'],
      ['Wings', '1.4 m each side'],
      ['Pit elevator 1', '13.96 m wide, 2.3 m deep, 33 seats'],
      ['Pit elevator 2', '14.75 m wide, 4.3 m deep, 45 seats'],
      ['Stage height (apron)', '1 m'],
      ['Seats', '614']
    ],
    note: 'Drawn as a rectangle from the published performance area.',
    src: ['https://www.artshousegroup.sg/images/venues-microsite/vtvch/venue/venue-info/victoria-theatre/VT_Technical_Specs_Updated_030623.pdf'],
    srcLabel: 'Victoria Theatre technical specifications (updated 3 Jun 2023)'
  },
  {
    id: 'sands', name: 'Sands Theatre, Marina Bay Sands',
    front: 16, rear: 16, depth: 15.21,
    basis: 'Proscenium opening 16.0 m, 15.21 m from back of proscenium to back wall',
    facts: [
      ['Proscenium opening', '16.0 m (w) x 10.0 m (h)'],
      ['With portal legs', '15.0 m widest, 12.0 m narrowest'],
      ['Back of proscenium to back wall', '15.21 m'],
      ['Apron', '1.61 m at centre line (not drawn)'],
      ['Pit lift as stage extension', '5.0 m from its front edge to back of proscenium'],
      ['Wall to counterweight edge', '35.99 m'],
      ['Seats', '1,679']
    ],
    note: 'The outline is the stage behind the proscenium, with the front edge on the proscenium line.',
    src: ['https://www.marinabaysands.com/content/dam/singapore/marinabaysands/master/main/home/entertainment/Sands-Theatre-Technical-Handbook.pdf'],
    srcLabel: 'Sands Theatre technical handbook'
  },
  {
    id: 'drama-centre', name: 'Drama Centre Theatre',
    front: 11, rear: 11, depth: 12,
    basis: 'Main performance area 11 m (w) x 12 m (d)',
    facts: [
      ['Main performance area', '11 m (w) x 12 m (d)'],
      ['Hard proscenium', '10.98 m (w) x 8 m (h)'],
      ['Setting line to rear wall', '14.9 m'],
      ['Forestage elevator', '10.9 m wide, 3.15 m deep, 36 seats'],
      ['Wings', 'Stage right 5 m, stage left 9 m'],
      ['Stage height (apron)', '0.88 m'],
      ['Piano', 'Yamaha C3 baby grand'],
      ['Seats', '615']
    ],
    note: 'Drawn as a rectangle from the published performance area.',
    src: ['https://www.artshousegroup.sg/images/venues-microsite/dctr/venues/venue-info/theatre/DCTH_Technicial_Specifications_(050725).pdf'],
    srcLabel: 'Drama Centre Theatre technical specifications (5 Jul 2025)'
  },
  {
    id: 'gateway', name: 'Gateway Theatre',
    front: 11, rear: 11, depth: 9.6,
    basis: 'Stage performance area 11 m (w) x 9.6 m (d)',
    facts: [
      ['Stage performance area', '11 m (w) x 9.6 m (d)'],
      ['Side stage to side stage', '24.6 m x 11.16 m'],
      ['Seats', '922 (stalls 527, circle 395)']
    ],
    note: 'Drawn as a rectangle from the published performance area.',
    src: ['https://gatewaytheatre.sg/wp-content/uploads/2025/01/Gateway-Theatre-Venue-Deck-250107.pdf'],
    srcLabel: 'Gateway Theatre venue deck (Jan 2025)'
  },
  {
    id: 'sota-dt', name: 'SOTA Drama Theatre',
    front: 14.9, rear: 14.9, depth: 8.7,
    basis: 'Maximum performance dimension 14.9 m (w) x 8.7 m (d)',
    facts: [
      ['Maximum performance area', '14.9 m (w) x 8.7 m (d)'],
      ['Proscenium', '14.9 m (w) x 7.2 m (h)'],
      ['False proscenium', '8.7 to 14.9 m wide'],
      ['Seats', '421']
    ],
    note: 'Drawn as a rectangle. There is also an orchestra pit and an extended apron. Their printed sizes are unclear, so ask SOTA.',
    src: ['https://www.sota.edu.sg/wp-content/uploads/2026/03/Tech-specs-DT-2026.pdf'],
    srcLabel: 'SOTA Drama Theatre tech specs 2026'
  },
  {
    id: 'sota-st', name: 'SOTA Studio Theatre',
    front: 12.8, rear: 12.8, depth: 10.5,
    basis: 'Performance area 12.8 m (w) x 10.5 m (d), standard seating',
    facts: [
      ['Performance area', '12.8 m (w) x 10.5 m (d), standard seating'],
      ['Clear height', '6.5 m'],
      ['Seats', '200 standard, 220 maximum']
    ],
    note: 'Drawn as a rectangle from the published performance area.',
    src: ['https://www.sota.edu.sg/wp-content/uploads/2026/03/Tech-specs-ST-2026.pdf'],
    srcLabel: 'SOTA Studio Theatre tech specs 2026'
  }
];
