import React from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Image from 'next/image';

interface FashionProduct {
    id: string;
    name: string;
    type: string;
    color: string;
    gender: string;
    season?: string;
    usage?: string;
    image_url: string;
    master_category?: string;
    sub_category?: string;
    score?: number;
}

interface FashionProductCardProps {
    product: FashionProduct;
    onViewDetails?: (productId: string) => void;
    onFindSimilar?: (productId: string) => void;
}

export function FashionProductCard({
    product,
    onViewDetails,
    onFindSimilar
}: FashionProductCardProps) {
    const [imageError, setImageError] = React.useState(false);

    const handleImageError = () => {
        setImageError(true);
    };

    const getImageSrc = () => {
        if (imageError) {
            return `/images/${product.id}.jpg`;
        }
        return product.image_url || `/images/${product.id}.jpg`;
    };

    const getSimilarityPercentage = () => {
        if (!product.score) return null;
        return Math.round(product.score * 100);
    };

    return (
        <Card className="fashion-product-card overflow-hidden hover:shadow-lg transition-shadow">
            <div className="relative aspect-[3/4] bg-gray-100">
                <Image
                    src={getImageSrc()}
                    alt={product.name}
                    fill
                    className="object-cover"
                    onError={handleImageError}
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />

                {product.score && (
                    <div className="absolute top-2 right-2 bg-green-500 text-white px-2 py-1 rounded-full text-xs font-semibold">
                        {getSimilarityPercentage()}% Match
                    </div>
                )}
            </div>

            <CardHeader className="pb-3">
                <CardTitle className="text-base line-clamp-2">{product.name}</CardTitle>
                <CardDescription className="text-xs">
                    {product.master_category && product.sub_category && (
                        <span>{product.master_category} → {product.sub_category}</span>
                    )}
                </CardDescription>
            </CardHeader>

            <CardContent className="pb-3">
                <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                        {product.gender}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                        {product.color}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                        {product.type}
                    </Badge>
                </div>

                {(product.season || product.usage) && (
                    <div className="mt-3 text-xs text-muted-foreground space-y-1">
                        {product.season && (
                            <div className="flex items-center gap-1">
                                <span className="font-medium">Season:</span>
                                <span>{product.season}</span>
                            </div>
                        )}
                        {product.usage && (
                            <div className="flex items-center gap-1">
                                <span className="font-medium">Usage:</span>
                                <span>{product.usage}</span>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>

            <CardFooter className="flex gap-2 pt-3">
                {onViewDetails && (
                    <Button
                        variant="default"
                        size="sm"
                        className="flex-1"
                        onClick={() => onViewDetails(product.id)}
                    >
                        View Details
                    </Button>
                )}
                {onFindSimilar && (
                    <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => onFindSimilar(product.id)}
                    >
                        Find Similar
                    </Button>
                )}
            </CardFooter>
        </Card>
    );
}

// Grid layout for multiple products
interface FashionProductGridProps {
    products: FashionProduct[];
    onViewDetails?: (productId: string) => void;
    onFindSimilar?: (productId: string) => void;
}

export function FashionProductGrid({
    products,
    onViewDetails,
    onFindSimilar
}: FashionProductGridProps) {
    if (products.length === 0) {
        return (
            <div className="text-center py-12 text-muted-foreground">
                No products found
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((product) => (
                <FashionProductCard
                    key={product.id}
                    product={product}
                    onViewDetails={onViewDetails}
                    onFindSimilar={onFindSimilar}
                />
            ))}
        </div>
    );
}
