import { PET_SPECIES } from '@/data/pets';

/** Chọn bạn đồng hành (ghi tên lần đầu + trang Bạn đồng hành). */
const PetPicker = ({ selected, onSelect }: { selected: string | null; onSelect: (id: string) => void }) => (
  <div className="pets">
    {PET_SPECIES.map(s => <button key={s.id} type="button" aria-pressed={selected === s.id} onClick={() => onSelect(s.id)} className={selected === s.id ? 'on' : ''}>
      <span><img src={s.img} alt="" loading="lazy" /></span>{s.name}
    </button>)}
  </div>
);

export default PetPicker;
