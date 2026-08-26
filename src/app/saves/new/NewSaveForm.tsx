'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { createSave } from './actions'
import { Trophy, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

interface Country {
  id: string
  name: string
}

interface Club {
  id: string
  country_id: string
  name: string
  reputation: number
  finance_balance: number
}

interface Props {
  countries: Country[]
  clubs: Club[]
}

export function NewSaveForm({ countries, clubs }: Props) {
  const [selectedCountry, setSelectedCountry] = useState<string>('')
  
  const filteredClubs = selectedCountry 
    ? clubs.filter(c => c.country_id === selectedCountry)
    : []

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="text-2xl flex items-center gap-2">
          <Trophy className="h-6 w-6 text-primary" />
          Nova Carreira
        </CardTitle>
        <CardDescription>
          Preencha seus dados e escolha o clube que você vai levar à glória.
        </CardDescription>
      </CardHeader>
      
      <form action={createSave}>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="managerName">Seu Nome (Treinador)</Label>
            <Input id="managerName" name="managerName" placeholder="Ex: Telê Santana" required minLength={3} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="country">País</Label>
            <select 
              name="country" 
              required 
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="" disabled>Selecione um país</option>
              {countries.map(country => (
                <option key={country.id} value={country.id}>
                  {country.name}
                </option>
              ))}
            </select>
          </div>

          {selectedCountry && (
            <div className="space-y-2">
              <Label htmlFor="club">Clube</Label>
              <select 
                name="club" 
                required 
                disabled={filteredClubs.length === 0}
                className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled selected>{filteredClubs.length > 0 ? "Selecione um clube" : "Nenhum clube encontrado"}</option>
                {filteredClubs.map(club => (
                  <option key={club.id} value={club.id}>
                    {club.name} (Reputação: {club.reputation})
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
        
        <CardFooter className="flex justify-between border-t pt-6">
          <Link href="/saves">
            <Button type="button" variant="ghost" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Button>
          </Link>
          <Button type="submit" disabled={!selectedCountry} className="px-8">
            Iniciar Jogo
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
