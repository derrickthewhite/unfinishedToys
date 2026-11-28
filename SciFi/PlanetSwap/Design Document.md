# Planet Broker

Manage an interplanetary empire by buying, building up, and defending planets.

Inspired by "Old Man's War" by John Scalzi.

## Core Data

### Planet Statistics

- Gravity
- Pressure
- Season length
- Oxygen
- Temperature
- Contaminants: present or not present, usually not present
  - Chlorine
  - Sulfur
  - Heavy metals
  - Radiation
  - Ammonia
- Biology
  - DNA version
    - DNA
    - MRL (L for lipid)
    - ABC (amino-based coding)
    - UGC (unique genetic code)
  - Protein code
    - Chirality (R or L)
    - Hydrophobic / structural (A, B, C, or D)
    - Charged (M, N, O, or P)
    - Reactive (X, Y, or Z)
- Ecology ratings: 0-10 scale for how strong the ecology is
  - Vibrance: strength of invasive species, weeds, etc.
  - Predator: how resilient, sneaky, or dangerous predators are to population and livestock
  - Pest: how resilient crop-eating pests are
  - Parasite: how dangerous and likely new parasites are from the ecology
- Mineral sites
  - Track only rare and ultra rare.
  - Most planets have 7-10 rare and 3-7 ultra rare sites.
- Location
  - X Y Z
  - Shape the generation cloud like a disk 1000 across and 100 thick.

### Race Statistics

Race stats are identical to planet stats and should probably be referenced rather than copied.

### Population Types

- Children
- Farmers
- Miners
- Workers
- Researchers
- Educators
- Culturals
- Service
- Warriors

## Infrastructure

### Space Infrastructure

- Fighters
- Freighters
- Shuttles

#### Logistics Roles

- Transports: high-volume local or orbital cargo movement within a planet's logistics network
- Freighters: interplanetary cargo movement between worlds
- Shuttles: short-range passenger or light cargo movement between ground and orbit

### Planet Infrastructure

#### Space Layer

- Space stations
- Space elevators
- Orbital rings
- Jump beacon

#### Planet-side Layer

- Farms (raw)
- Farms (terraformed)
- Mines
  - Broader than a proper mine; also includes logging trucks and similar extraction equipment.
- Factories
- Fortifications
- Transports
- Military
- Housing
- Habitat

### Mine Types

- Organics: wood, petroleum, coal, etc.
- Silicates: concrete, brick, stone, sand, etc.
- Structural: iron, aluminum, copper, etc.
- Rare: 10 types
- Ultra rare: 20 types

### Infrastructure Levels

All infrastructure requires a base cost of 10 silicates and 5 structural.

| Level | Additional requirements | Output multiplier |
| --- | --- | --- |
| Powered | 3 labor + 5 structural | x1 |
| Powered II | 5 labor + 5 structural + 5 rare | x2 |
| Automated | 7 labor + 5 structural + 10 rare | x3 |
| Automated II | 10 labor + 5 structural + 10 rare + 5 ultra rare | x5 |
| Automated III | 15 labor + 5 structural + 10 rare + 10 ultra rare | x7 |
| Auto-maintained I | 20 labor + 5 structural + 10 rare + 15 ultra rare | x10 |
| Auto-maintained II | 25 labor + 5 structural + 10 rare + 20 ultra rare | x15 |

Each infrastructure takes a single unit of population to operate it. Its level increases how much it produces.

- Staffing is constant across all infrastructure levels.
- Higher levels increase output, not staffing.
- Higher levels primarily represent use of rarer and more advanced components.

### Factory Types

- Planet infrastructure factories
  - Each infrastructure type needs its own factory.
- Parts
  - Allows bundling of rare elements for shipping and adapting later.

## Production Rules

### Basic Creation Rules

- The base game time unit is 1 year per turn.
- Each population unit eats 1 food per year.
- Farms create a base of 10 food.
  - Output is modified by biological matching and infrastructure level.
  - Terraformed farms have strong advantages, but should be expensive.
- Every 5 farmer units create 1 child unit if food is available.
  - For now, only farmers create population growth.
- Mines create a base of 1 unit of the target resource.
- Factories create a base of 1 labor.
  - Labor is a build good used to construct things.
  - Labor produced by a factory can only be used for items that factory type can build.
  - Example: an automated factory building other automated factories, given sufficient mined resources, builds 1 in 3 years with 2 labor left over.
- A transport can move a base of 10 units.
- A freighter can move 1 unit between planets.

### Population Rules

- Population does not age in the initial version.
- Non-farmer roles replace themselves by default.
- Children are converted into other population types by educators.
- One educator can turn one other population unit into a different population type per year.
  - This is often, but not always, used on children.

### Ecology and Biological Matching

- If a population does not have complete protein compatibility, it must import protein.
- Poor ecological matching applies morale and efficiency limitations.
- Terraformed farms reduce some biological mismatch problems, but are much more expensive.

### Rare Resource Role

- Rare and ultra rare resources mainly serve as gating materials for higher-tier infrastructure.
- Some space infrastructure, including all ships, requires rare or ultra rare materials to be built at all.

### Additional Creation Rules

- Todo: prices for things other than mines, factories, and farms
- Todo: penalties for food production and other production

## Implementation Phases

1. Empire state
   - Track settled planets, known planets, ownership, and empire inventories.
2. Planet generation
   - Generate location, environment, ecology, biology, and mineral sites.
3. Species and biological match scoring
   - Use the shared planet / race stat model and compute food, morale, and efficiency effects.
4. Basic planet infrastructure
   - Support farms, mines, factories, housing, habitats, and logistics capacity.
5. Run a basic yearly turn
   - Resolve food, extraction, production, shipping, and construction.
6. Population rules
   - Resolve farmer growth, educator conversion, and role reassignment.
7. Planet exploration and expansion
   - Discover worlds, evaluate habitability, and establish colonies.
8. Trade system
   - Move food, protein, industrial goods, and strategic materials across the empire.
9. Ecology penalties and mitigation
   - Apply predator, pest, parasite, and mismatch penalties; allow terraforming and imports to offset them.
10. Combat
    - Add fleets, planetary defense, and military infrastructure.
11. Diplomacy
    - Add other empires, treaties, claims, and non-military pressure.

### Minimum Playable Slice

Before combat and diplomacy, the game should support a complete economic loop:

- Generate planets and species-compatible colonists
- Settle or manage multiple planets
- Build farms, mines, factories, housing, and habitats
- Grow or convert population
- Ship goods between worlds
- Handle food, protein, ecology mismatch, and infrastructure progression
- Reach stable growth or collapse based on player decisions

## Development Constraints

- Build UI and AI as development progresses.
- Build AI as an alternate UI.
- Keep model and UI separate.
- UI is a combination of HTML and JavaScript canvas.
- Long term, this should be able to run online through a database-backed system, so the model interface should stay clean.

## Data Structures

### Bird's-Eye View

The game model can be organized into the following top-level objects:

- GameState
  - Global clock, turn number, rules, empires, planets, routes, and static definitions
- Empire
  - What the player owns, knows about, can ship, and can build
- Planet
  - The environmental world state, local stockpiles, population, and infrastructure
- SpeciesProfile
  - The biological profile used for compatibility and ecological matching
- PopulationLedger
  - Counts of population by role and the yearly conversions between roles
- InfrastructureAsset
  - A buildable asset with a type, level, staffing, and output behavior
- ResourceLedger
  - Quantities of food, protein, labor, minerals, parts, and strategic materials
- LogisticsNetwork
  - Routes, transport capacity, freight capacity, and shipment orders
- ProductionQueue
  - Items under construction and the resources/labor assigned to them
- RuleSet
  - Tunable constants for yields, upkeep, compatibility penalties, and build costs

### Detailed Data Structure Plan

#### GameState

- `currentYear`
- `turnNumber`
- `rules: RuleSet`
- `empires: Empire[]`
- `planets: Planet[]`
- `routes: Route[]`
- `definitions: StaticDefinitions`
- `events: GameEvent[]`

Responsibilities:

- Own the authoritative simulation state
- Run yearly turn resolution in a deterministic order
- Keep model logic independent from the UI

#### Empire

- `id`
- `name`
- `knownPlanetIds`
- `settledPlanetIds`
- `stockpile: ResourceLedger`
- `shipInventory: ShipInventory`
- `policies`
- `constructionTemplates`

Responsibilities:

- Track what an empire knows, owns, and can move
- Hold shared inventories if some resources are empire-level rather than local
- Provide the player-facing strategic layer

#### Planet

- `id`
- `name`
- `location: Vector3`
- `ownerEmpireId`
- `planetStats: PlanetStats`
- `nativeBiology: SpeciesProfile`
- `colonySpecies: SpeciesProfile`
- `population: PopulationLedger`
- `infrastructure: InfrastructureAsset[]`
- `localStockpile: ResourceLedger`
- `buildQueue: ProductionQueue`
- `planetModifiers: PlanetModifier[]`
- `surveyState`

Responsibilities:

- Store all local simulation state for a world
- Resolve local production, upkeep, and penalties
- Expose a single interface for UI rendering and AI evaluation

#### PlanetStats

- `gravity`
- `pressure`
- `seasonLength`
- `oxygen`
- `temperature`
- `contaminants`
- `ecologyRatings`
- `mineralSites`

Responsibilities:

- Represent the immutable or slow-changing properties of a world
- Feed habitability, compatibility, and yield formulas

#### SpeciesProfile

- `dnaVersion`
- `proteinCode`
- `preferredGravity`
- `preferredPressure`
- `preferredTemperature`
- `oxygenTolerance`
- `contaminantTolerance`
- `ecologyAdaptation`

Responsibilities:

- Represent colonist biology and compatibility calculations
- Reuse the same schema for world-native and colonist species data

#### PopulationLedger

- `children`
- `farmers`
- `miners`
- `workers`
- `researchers`
- `educators`
- `culturals`
- `service`
- `warriors`
- `annualChanges`

Responsibilities:

- Track current headcount by role
- Apply growth, conversion, and reassignment each turn
- Keep role changes auditable for UI summaries

#### InfrastructureAsset

- `id`
- `type`
- `domain`
- `level`
- `assignedPopulation`
- `status`
- `buildProgress`
- `outputProfile`
- `maintenanceProfile`

Responsibilities:

- Represent a single farm, mine, factory, habitat, or orbital asset
- Encapsulate level-based output multipliers and resource needs
- Allow individual damage, disablement, or upgrade later

#### ResourceLedger

- `food`
- `protein`
- `labor`
- `organics`
- `silicates`
- `structural`
- `rare: Record<string, number>`
- `ultraRare: Record<string, number>`
- `parts`

Responsibilities:

- Hold fungible resource counts in one place
- Support both local and empire-level inventories
- Make transport and UI tables straightforward

#### LogisticsNetwork and Route

Route fields:

- `id`
- `fromPlanetId`
- `toPlanetId`
- `distance`
- `transportCapacity`
- `freighterCapacity`
- `shuttleCapacity`
- `risk`

Logistics responsibilities:

- Separate local movement, orbital movement, and interplanetary movement
- Resolve shipping bottlenecks clearly
- Give the UI a route-based planning surface

#### ProductionQueue and BuildOrder

Build order fields:

- `id`
- `itemType`
- `sourceFactoryType`
- `targetPlanetId`
- `requiredResources`
- `requiredLabor`
- `storedProgress`
- `priority`
- `status`

Responsibilities:

- Track partial construction over multiple years
- Enforce that only the correct factory type can contribute labor
- Support future automation and AI planning

#### RuleSet

- `foodPerPopulation`
- `farmBaseOutput`
- `mineBaseOutput`
- `factoryBaseLabor`
- `transportBaseCapacity`
- `freighterBaseCapacity`
- `infrastructureLevelMultipliers`
- `compatibilityPenaltyRules`
- `terraformingRules`
- `populationConversionRules`

Responsibilities:

- Keep balancing constants out of the core entity data
- Make simulation tuning safer without changing model structure

### Notes for Implementation

- Prefer IDs and references between top-level objects instead of deep object nesting.
- Keep planet simulation deterministic so AI and replays can use the same model.
- Treat yearly turn resolution as explicit phases: upkeep, production, shipping, construction, then population conversion.
- Keep UI view-model code separate from simulation objects.

## UI Directions

### Option 1: Star Ledger

Concept:

- A spreadsheet-like empire management UI focused on clarity, sorting, filters, and production chains.

Core screens:

- Empire overview table of all planets
- Planet detail panel with resource, population, and infrastructure cards
- Trade routes table with bottleneck indicators
- Build queue and shipment planner sidebars

Strengths:

- Fast to implement
- Easy to compare many planets
- Strong fit for economy balancing and debugging
- Good for an AI alternate UI because it mirrors structured state well

Risks:

- Can feel dry or overly administrative
- Planet identity and atmosphere may be weak

Best if:

- The first goal is making the simulation legible and testable

### Option 2: Colony Atlas

Concept:

- A map-first planetary interface with a star map for interplanetary play and a colony surface panel for local management.

Core screens:

- Starmap canvas with planets, routes, ownership, and fleet lanes
- Planet sheet with layered local readouts for farms, mines, habitats, and orbital assets
- Logistics planner that visually traces cargo origin and destination
- Event ribbon for shortages, mismatch penalties, and completed builds

Strengths:

- Strong sense of place and scale
- Makes exploration and expansion feel concrete
- Better visual separation between local and empire-level decisions

Risks:

- More UI complexity early
- Harder to tune efficiently than a table-driven interface

Best if:

- Exploration, geography, and route planning are core to the feel of the game

### Option 3: Planet Broker Terminal

Concept:

- A command-console-inspired interface where the player works through high-signal dashboards, alerts, and action queues.

Core screens:

- Executive dashboard with shortages, opportunities, and yearly deltas
- Planet dossier pages with expandable systems
- Command queue for build, ship, settle, and convert-population actions
- Analyst panes for compatibility, ecology, and production forecasts

Strengths:

- Strong thematic identity
- Can present complex systems through guided summaries instead of giant tables
- Good fit for later AI-assisted recommendations

Risks:

- Needs careful information design to avoid hiding key numbers
- More design work to keep actions discoverable

Best if:

- The game should feel like strategic command under uncertainty rather than pure spreadsheet management

## Notes

- The model should treat planet stats and species stats as compatible schemas so matching logic stays simple.
- Protein is likely important enough to be a first-class resource rather than a hidden modifier.
- If factories produce labor as a constrained construction resource, the build queue should always show unused labor carryover.
- Transports, freighters, and shuttles should probably remain separate systems even if the first playable slice abstracts one or two of them.

## Review Questions

- Should transports be purely planet-local, or do they also cover orbital movement to stations and elevators?
- Are fighters, freighters, and shuttles individual units, squadrons, or abstract capacity points in the first playable version?
- Does each planet have a single colony species profile, or can multiple species / populations coexist on the same world early on?
- Should protein be represented as a global resource type, or should it be split by compatibility class?
- How many rare and ultra rare resource types do you want named up front versus left abstract until balancing?
- Do parts exist only for shipping convenience, or can they also substitute for some finished-goods construction requirements?
- Should housing and habitat be separate because one is open-air and one is sealed, or do they also imply different population caps and upkeep rules?
- Does morale matter in the first playable slice, or should ecological mismatch only affect efficiency at first?
- When a colony lacks food or protein, do people die, stop growing, lose efficiency, or some combination of those?
- Do you want the first AI to act as a full opponent, or as an advisor / auto-governor for the player's empire?





