-- Shop checkout notes, 6 blog posts and the rest of the shop catalogue.
-- Run once in Supabase SQL Editor after schema.sql, categories.sql and stock.sql. Safe to run again;
-- it never overwrites posts or new products you have since edited.
-- Prices, sizes and stock counts are PLACEHOLDERS: check them in Admin > Products before selling.
-- ---------------------------------------------------------------- checkout notes (pickup or delivery, address)
alter table public.orders add column if not exists note text not null default '';

drop function if exists public.place_order(text,text,text,jsonb);
-- p_items: [{"id": "<product uuid>", "qty": 2}]. Prices always come from the database.
create or replace function public.place_order(p_name text, p_email text, p_phone text, p_items jsonb, p_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare v_contact uuid; v_order uuid; v_item jsonb; v_product public.products; v_qty int; v_total bigint := 0;
begin
  perform public.check_person(p_name, p_email, p_phone);
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Your cart is empty.'; end if;
  v_contact := public.find_or_create_contact(trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), 'order');
  insert into public.orders (contact_id, name, email, phone, note)
  values (v_contact, trim(p_name), trim(coalesce(p_email,'')), trim(coalesce(p_phone,'')), left(coalesce(p_note,''), 500)) returning id into v_order;
  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'id')::uuid and active;
    v_qty := (v_item->>'qty')::int;
    if v_product.id is null then raise exception 'An item in your cart is no longer available.'; end if;
    if v_qty is null or v_qty not between 1 and 100 then raise exception 'Invalid quantity.'; end if;
    insert into public.order_items (order_id, product_id, name, price_cents, qty) values (v_order, v_product.id, v_product.name, v_product.price_cents, v_qty);
    v_total := v_total + v_product.price_cents::bigint * v_qty;
  end loop;
  update public.orders set total_cents = v_total where id = v_order;
end $$;

grant execute on function public.place_order(text,text,text,jsonb,text) to anon, authenticated;

-- ---------------------------------------------------------------- blog
update public.posts set status = 'draft' where slug like 'sample-%';

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000001', 'Front yard landscaping ideas for Niagara homes', 'front-yard-landscaping-ideas-niagara', '/img/hero-end.jpg', 'Front yard landscaping ideas for Niagara homes: clear entry paths, layered planting, four-season interest and lighting that lasts.',
$post$Your front yard is the first thing anyone sees, and the part of your property you pass through every day. In Niagara it also has to cope with wet springs, warm summers, road salt and snow piled along the driveway. These ideas are built around that.

## Start with the walk to the door

A generous, clearly edged path does more for curb appeal than any single plant. Aim for a width where two people can walk side by side. A gentle curve feels welcoming, but keep it purposeful: people will cut across a path that wanders for no reason.

## Plant in three layers

- **Back:** one or two small trees or upright evergreens to frame the house without hiding windows.
- **Middle:** shrubs such as hydrangea, ninebark or boxwood for structure.
- **Front:** perennials and grasses that repeat in groups of three or five.

Repeating a small number of plants looks calmer than collecting one of everything, and it is much easier to maintain.

## Design for winter too

Niagara gardens are bare for a long stretch of the year. Evergreens, red-twig dogwood, ornamental grasses left standing and a well-shaped tree all keep the front yard interesting when the flowers are gone.

## Keep salt and snow in mind

Leave room beside the driveway and sidewalk for snow. Avoid placing tender shrubs where the plow throws it, and choose salt-tolerant plants along the road edge.

## Add light where people walk

Low fixtures along the path and at steps make the entry safer and show off texture after dark. A few well-placed lights look better than a long, evenly spaced row.

## Plan before you dig

## How to budget a front yard project

Decide what bothers you most today and fix that first. For many homes it is a narrow or cracked walk, a crowded foundation bed or a dark entry. A clear plan lets you build in stages: hard surfaces and grading first, then trees, then shrubs and perennials, and finally lighting. Planting before the walk is rebuilt usually means planting twice.

## Common questions

**When is the best time to landscape a front yard in Niagara?**
Spring and early fall are the most forgiving for planting because the soil is workable and the heat is mild. Paths and steps can be built through most of the growing season. Design work is well suited to winter.

**How can I make a small front yard look bigger?**
Use fewer kinds of plants, keep the tallest ones at the corners, and give the walk a simple, continuous line. A clean bed edge makes the whole yard read as one space.

**What is a low-maintenance front yard?**
It is one where the plants fit their space without constant pruning, the beds are mulched and the edges are clear. It still needs seasonal care, just less of it.

Sketch the yard, note where water sits after rain, and request utility locates through Ontario One Call before digging. If you would like a second pair of eyes, [book a consultation](/book). You can also read our guide to [plants that do well in Niagara](/blog/best-plants-for-niagara-gardens).$post$, 'published', now() - interval '0 days')
on conflict do nothing;

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000002', 'Best perennials and shrubs for Niagara gardens', 'best-plants-for-niagara-gardens', '/img/plantscapes.jpg', 'Reliable perennials, grasses and shrubs for Niagara gardens, with advice on sun, shade, soil and planting for colour from spring to frost.',
$post$Niagara enjoys some of the mildest winters in Ontario, which widens the choice of plants. The best results still come from matching each plant to its spot: how much sun it gets, how the soil drains and how exposed it is to wind off the lakes.

## For sunny beds

- **Coneflower (Echinacea):** long summer bloom, loved by pollinators, seed heads for winter.
- **Black-eyed Susan:** dependable colour into early fall.
- **Catmint:** soft, fragrant edging that handles dry spells.
- **Sedum:** thick leaves store water, with flowers late in the season.

## For shade

- **Hosta:** big foliage that fills space under trees.
- **Japanese forest grass:** bright, flowing texture.
- **Astilbe:** feathery blooms where the soil stays moist.
- **Ferns:** a calm backdrop for almost anything.

## Shrubs that do the heavy lifting

Hydrangea gives months of flowers. Ninebark offers coloured leaves and peeling bark. Serviceberry has spring blossom, berries and fall colour. Boxwood and yew provide the evergreen bones.

## Grasses for movement

Feather reed grass stands upright through winter. Switchgrass is native to Ontario and turns warm shades in fall. Cut grasses back in early spring rather than autumn.

## Soil first

Many Niagara yards have heavy clay. Work compost into the planting area, avoid planting when the soil is sticky, and finish with 5 to 7 cm of mulch. Keep mulch a few centimetres away from stems and trunks.

## Watering the first year

New plants need deep, regular watering until their roots settle, even drought-tolerant ones. A slow soak once or twice a week is better than a daily sprinkle.

## Plan for colour in every season

- **Spring:** bulbs, serviceberry blossom and fresh foliage.
- **Summer:** hydrangea, coneflower, catmint and daylilies.
- **Fall:** grasses, sedum and the red leaves of maples and shrubs.
- **Winter:** evergreens, seed heads and interesting bark.

Walk past a new bed in your mind once for each season. If one season is empty, add one or two plants that carry it.

## Common questions

**When should I plant perennials in Niagara?**
After the risk of hard frost has passed in spring, or in early fall so roots can settle before winter.

**How far apart should plants go?**
Space them for their mature width, as printed on the tag. A new bed looks sparse at first, and mulch covers the gaps until the plants fill in.

**Do native plants help?**
Yes. Plants such as switchgrass, serviceberry and coneflower support pollinators and birds, and tend to cope well once established in a suitable spot.

Browse plants and mulch in [our shop](/shop), or ask us to [design the planting for you](/book).$post$, 'published', now() - interval '7 days')
on conflict do nothing;

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000003', 'Flagstone, pavers or natural stone: choosing a patio in Niagara', 'patio-stone-guide-niagara', '/img/hardscapes.jpg', 'Compare flagstone, concrete pavers and natural stone slabs for a Niagara patio, and learn why the base matters more than the surface.',
$post$A patio is the room you add without building walls. The surface you pick sets the mood, but what lies underneath decides whether it is still level after several winters.

## Concrete pavers

Pavers come in many colours and sizes and lay in repeating patterns. If one settles or stains, it can be lifted and replaced. They suit modern and traditional homes alike.

## Flagstone

Irregular flagstone has a relaxed, natural look. Every joint is different, so it takes more time to fit. Choose pieces thick enough for the job and a surface with some grip.

## Cut natural stone

Square-cut slabs look crisp and formal. They cost more, and the stone should be chosen for freeze and thaw: some soft stones flake after a few winters.

## The base is the real project

- Excavate to remove topsoil.
- Build a compacted gravel base in layers.
- Set the surface on a level bedding layer.
- Slope the finished patio away from the house.
- Edge it so the pieces cannot drift outward.

Skipping compaction is the most common reason patios heave or sink.

## Size it around how you live

Set out your table and chairs, then add space to push a chair back and walk behind it. If you want a fire feature, check your municipality's open air burning rules before you build.

## Care

Sweep often, refill joint sand when it wears away, and use a plastic shovel in winter. Go easy on de-icing salt, especially in the first winter.

## Where the money goes

Most of the effort in a patio is out of sight: removing soil, hauling material away and compacting gravel. Access to the backyard matters too, because work carried by hand takes longer. Curves, steps and inlays add cutting time. When you compare quotes, ask each one how deep the base will be and how water will drain.

## Common questions

**Can I build a patio on top of an old concrete slab?**
Sometimes, if the slab is sound and slopes away from the house. A cracked or heaving slab will pass its movement on to the new surface.

**Which patio material is best for winter?**
Dense concrete pavers and hard natural stones both do well when the base drains properly. The base matters more than the label.

**Why are weeds growing between my pavers?**
Seeds settle into the joints from above. Sweeping often and refilling joints with sand designed for the purpose keeps them in check.

See our [stone and patio products](/shop) or [book a site visit](/book). For level changes, read our [retaining wall guide](/blog/retaining-wall-guide-ontario).$post$, 'published', now() - interval '14 days')
on conflict do nothing;

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000004', 'Retaining walls in Ontario: materials, drainage and permits', 'retaining-wall-guide-ontario', '/img/walls.jpg', 'What to know before building a retaining wall in Ontario: material choices, drainage behind the wall, when to call an engineer and permits.',
$post$A retaining wall turns a slope you cannot use into flat ground you can. It also holds back a great deal of weight, especially when the soil is wet, so it pays to get the details right.

## Choosing a material

- **Segmental block:** interlocking units with a consistent look, well suited to curves.
- **Natural stone:** a timeless finish that softens beautifully with planting.
- **Armour stone:** large boulders set by machine for bold, sturdy edges.
- **Timber:** economical, with a shorter life than stone.

## Drainage matters most

Water trapped behind a wall pushes against it and freezes in winter. A good wall has clear stone behind it, filter fabric to keep soil out of the stone and, in most cases, a drain pipe that lets water escape.

## Start below grade

The first course sits partly buried on a compacted base. A slight lean back into the slope adds stability. If the first course is not level, every course above will show it.

## Engineers and permits

Taller walls, often those over about one metre, may need an engineer's design and a building permit. The same can apply to a wall near a property line, driveway or building. Rules differ between municipalities, so check with yours before work starts, and request utility locates through Ontario One Call.

## Warning signs on an old wall

- Bulging or leaning
- Cracked or shifted blocks
- Soil washing through joints
- Water pooling at the top

A wall showing these should be looked at before the next freeze.

## Make it part of the garden

## Questions to ask before you hire

- How deep is the base, and what is it made of?
- What goes behind the wall, and where does the water come out?
- Who checks whether a permit or engineered design is needed?
- How are corners, curves and the top course finished?
- What happens to the soil that is dug out?

Good answers are specific to your yard. A wall that looks fine on the day it is built can still fail later if drainage was skipped.

## Common questions

**How long does a retaining wall last?**
It depends on the material, the drainage and the load behind it. A well-drained stone or block wall can serve for decades, while timber usually needs replacing sooner.

**Can I plant right behind a wall?**
Yes, with shallow-rooted shrubs, grasses and ground covers. Keep large trees well back so roots and weight do not push on the wall.

**Should I replace or repair a leaning wall?**
A lean usually points to a drainage or base problem, so resetting only the top blocks rarely lasts.

Plant trailing juniper or thyme above to spill over the edge, and add steps with low lights. [Book a consultation](/book) and we will walk the slope with you.$post$, 'published', now() - interval '21 days')
on conflict do nothing;

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000005', 'Fall yard clean-up checklist for Niagara', 'fall-yard-cleanup-checklist-niagara', '/img/maintenance.jpg', 'A practical fall yard clean-up checklist for Niagara: leaves, lawn, beds, trees, irrigation and getting ready for snow.',
$post$A few weekends in autumn save a lot of repair work in spring. Work through this list from early October until the ground freezes.

## Lawn

- Keep mowing while the grass grows, lowering the height slightly for the last cut.
- Rake or mulch leaves so they do not smother the turf.
- Aerate compacted areas and overseed bare patches early in the season.
- Apply a fall fertilizer if the lawn needs it.

## Garden beds

- Remove diseased leaves and stems rather than composting them.
- Leave sturdy seed heads and grasses for birds and winter interest.
- Plant spring bulbs before the ground freezes.
- Top up mulch around tender plants once the soil has cooled.

## Trees and shrubs

Water evergreens well before freeze-up. Wrap or screen those exposed to wind or road salt. Remove dead or damaged branches, and leave major pruning of spring bloomers until after they flower.

## Water lines and features

Drain and blow out irrigation lines, shut off outdoor taps from inside and bring in hoses. Net ponds to catch leaves and follow your pump maker's winter instructions.

## Get ready for snow

- Mark driveway edges and garden borders with stakes.
- Move pots and furniture that could crack.
- Decide where snow will be piled.
- Arrange snow removal before the first storm, not during it.

## Want it done for you?

## A simple schedule

**Early October:** overseed, aerate, and divide or plant perennials while the soil is warm.

**Late October:** plant bulbs, clear leaves and cut back diseased growth.

**November:** drain water lines, protect tender shrubs, mark edges for snow and give the lawn its last cut.

Weather shifts from year to year, so let the trees and soil guide you more than the calendar.

## Common questions

**Should I cut back all my perennials in fall?**
No. Remove anything diseased or floppy, and leave sturdy stems and seed heads to feed birds and hold snow.

**Is it bad to leave leaves on the lawn?**
A thick, wet layer can smother grass over winter. A thin layer can be mulched with the mower, and extra leaves can go into garden beds.

**When should I book snow removal?**
In early fall, so routes and priorities are set before the first storm.

We offer property maintenance and snow removal across the Niagara Region. [Book a visit](/book) or read about [building a garden that looks good all year](/blog/front-yard-landscaping-ideas-niagara).$post$, 'published', now() - interval '28 days')
on conflict do nothing;

insert into public.posts (id, title, slug, cover_url, excerpt, content, status, published_at) values
  ('a1000000-0000-4000-8000-000000000006', 'Backyard water features: ponds, waterfalls and upkeep', 'backyard-water-features-guide', '/img/water.jpg', 'Plan a backyard pond, waterfall or bubbling rock: placement, pump size, safety and year-round care in a cold climate.',
$post$Moving water cools a garden on a hot afternoon, softens traffic noise and draws birds. Features range from a single bubbling stone to a planted pond with a cascade.

## Pick a type

- **Bubbling rock or urn:** water returns to a hidden reservoir. Little upkeep and no open water.
- **Pondless waterfall:** the sound and movement of a falls without a deep pool.
- **Pond:** room for aquatic plants and, if deep enough, fish.

## Choose the spot

Place it where you can see it from indoors or from the patio. Avoid the lowest point of the yard, where runoff carries soil and fertilizer into the water. A few hours of shade helps keep algae down.

## Pumps and power

The pump has to suit the volume of water and the height it is lifted. Outdoor electrical work should be done by a licensed electrician with a ground fault protected circuit.

## Safety first

Even shallow water is a risk for young children. Consider a pondless design, and check local bylaws, as deeper water may need fencing.

## Through the seasons

- **Spring:** clear debris, clean the filter and restart the pump.
- **Summer:** top up water and thin fast-growing plants.
- **Fall:** net leaves before they sink.
- **Winter:** follow the maker's advice on removing the pump. Keep an opening in the ice if fish stay in.

## Make it look natural

Vary the size of the rocks, bury part of each one and let plants overlap the edges. A feature should look as though the garden grew around it.

## What upkeep really takes

A small bubbling rock needs little more than topping up and an occasional pump clean. A pond asks for more: skimming leaves, checking the filter, thinning plants and watching the water level. Be honest about how much time you enjoy spending on it, and size the feature to match.

## Common questions

**Will a water feature attract mosquitoes?**
Mosquitoes lay eggs in still water. A running pump, and fish in a pond, make it far less inviting.

**Do I have to drain it for winter?**
Small fountains are usually drained and covered. Ponds with fish are kept full, with an opening in the ice. Follow the maker's advice for pumps and filters.

**Can a water feature go on a slope?**
Yes. A slope is a natural fit for a cascade, often built together with stonework or a retaining wall.

Thinking about one for your yard? [Book a consultation](/book).$post$, 'published', now() - interval '35 days')
on conflict do nothing;

-- ---------------------------------------------------------------- shop
update public.products set name = 'Premium Cedar Mulch', description = 'Shredded cedar mulch that holds moisture, slows weeds and finishes a bed neatly.

One cubic yard, delivered locally. Spread 5 to 7 cm deep and keep it away from trunks.', image_url = '/img/shop/mulch.jpg' where id = 'b0000000-0000-4000-8000-000000000001' and name like '%(Sample)';
update public.products set name = 'Perennial Planter Kit', description = 'Twelve perennials chosen for part sun, with a simple planting plan.

A quick way to fill a new bed with colour that returns each year.' where id = 'b0000000-0000-4000-8000-000000000002' and name like '%(Sample)';
update public.products set name = 'Natural Stone Stepping Set', description = 'Six flagstone steppers for a path across a lawn or through a border.

Set each stone on a bed of compacted gravel so it sits flush and stable.' where id = 'b0000000-0000-4000-8000-000000000003' and name like '%(Sample)';
update public.products set name = 'Seasonal Maintenance Visit', description = 'One visit for clean-up, edging, pruning and bed care.

We will contact you to arrange a date. Larger properties are quoted separately.' where id = 'b0000000-0000-4000-8000-000000000004' and name like '%(Sample)';

insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000001', 'Natural River Rock', 'Smooth, rounded stone for dry creek beds, pond edges and low-care borders.

Sold by the cubic yard. Rinse before using around water features.', 9500, 25, (select id from public.categories where name = 'Stone' limit 1), '/img/shop/river-rock.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000002', 'Flagstone Patio Pack', 'Irregular natural flagstone in warm tones, for patios, landings and garden paths.

One pack covers roughly 50 square feet. Lay on a compacted gravel base.', 34000, 10, (select id from public.categories where name = 'Stone' limit 1), '/img/shop/flagstone.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000003', 'Stone Fire Pit Kit', 'A round stone block fire pit with cap stones, sized for a family patio.

Check your local open air burning rules before use. Assembly on a level, non-combustible base is required.', 65000, 6, (select id from public.categories where name = 'Stone' limit 1), '/img/shop/fire-pit.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000004', 'Garden Wall Block Pallet', 'Tumbled wall stone for low garden walls and raised beds.

One pallet builds about 20 square feet of wall face. Taller walls may need engineering and a permit.', 48000, 8, (select id from public.categories where name = 'Stone' limit 1), '/img/shop/wall-block.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000005', 'Japanese Maple', 'A small ornamental tree with deep red, finely cut leaves.

Prefers part shade, shelter from strong wind and soil that drains well. Potted, ready to plant.', 13500, 12, (select id from public.categories where name = 'Plants' limit 1), '/img/shop/maple.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000006', 'Ornamental Grass Trio', 'Three upright grasses that add movement and stay standing into winter.

Best in full sun. Cut back in early spring.', 7500, 30, (select id from public.categories where name = 'Plants' limit 1), '/img/shop/grasses.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000007', 'Hydrangea Shrub', 'A generous flowering shrub with large cream blooms from summer into fall.

Sun to part shade. Water deeply during its first year.', 5500, 40, (select id from public.categories where name = 'Plants' limit 1), '/img/shop/hydrangea.jpg') on conflict do nothing;
insert into public.products (id, name, description, price_cents, stock, category_id, image_url) values
  ('b1000000-0000-4000-8000-000000000008', 'Low-Voltage Path Light Set', 'Six warm path lights to guide the way to your door.

Transformer and cable included. Plug into an outdoor ground fault protected outlet.', 18900, 15, null, '/img/shop/path-light.jpg') on conflict do nothing;
