require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server')
const {dayTitle,splitByDay}=require('../src/lib/expense-days.ts')
const {categoryTone}=require('../src/lib/expense-icons.ts'),{colorParaCategoria}=require('../src/hooks/useChartTheme.ts')
const {CategoryBadge}=require('../src/components/gastos/CategoryBadge.tsx')
const {VistaSinAgrupar}=require('../src/components/detalle-gastos/VistaSinAgrupar.tsx')
const now=new Date(2027,0,1,9)
const gasto=(id,fecha,monto)=>({id,descripcion:`Gasto ${id}`,monto,fecha,categoria:{nombre:'Salud'},metodo_pago:{nombre:'Efectivo'}})
const lista=[gasto(1,'2027-01-01',5),gasto(2,'2027-01-01',2.5),gasto(3,'2026-12-30',10)]

test('los días se llaman Hoy, Ayer o por su fecha, con el año si es otro',()=>{
  assert.equal(dayTitle('2027-01-01',now),'Hoy');assert.equal(dayTitle('2026-12-31',now),'Ayer')
  assert.match(dayTitle('2026-12-30',now),/^Miércoles 30 de diciembre 2026$/);assert.match(dayTitle('2027-01-19',now),/^Martes 19 de enero$/)
})
test('cada día lleva su total y respeta el orden recibido',()=>{
  assert.deepEqual(splitByDay(lista).map(d=>[d.day,d.total,d.gastos.length]),[['2027-01-01',7.5,2],['2026-12-30',10,1]])
  assert.deepEqual(splitByDay([...lista].reverse()).map(d=>d.day),['2026-12-30','2027-01-01']);assert.deepEqual(splitByDay([]),[])
})
test('la lista del teléfono va por días solo cuando se ordena por fecha',()=>{
  const render=by=>renderToStaticMarkup(React.createElement(VistaSinAgrupar,{gastos:lista,activeFiltersCount:0,formatMoney:x=>`$${x.toFixed(2)}`,formatDate:x=>`F${x}`,onDeleteGasto(){},sort:{by,order:'desc',onSort(){}}}))
  assert.equal((render('date').match(/<section/g)||[]).length,2);assert.match(render('date'),/\$7\.50/)
  assert.doesNotMatch(render('amount'),/<section/)
})
test('la barra, el ícono y la pastilla de una categoría comparten color',()=>{
  const serie=['1','2','3','4','5']
  for(const name of ['Salud','Compras','Alimentación','Ocio','Hogar','Mascotas']){
    const tone=categoryTone(name);assert.equal(`text-chart-${colorParaCategoria(name,serie)}`,tone,name)
    assert.match(renderToStaticMarkup(React.createElement(CategoryBadge,{name})),new RegExp(`bg-${tone.slice(5)}/15`))
  }
})
